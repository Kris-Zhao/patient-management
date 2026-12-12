import { randomUUID } from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { firestore } from '../src/firestore.js';

const validFields = {
  firstName: 'Mira',
  lastName: 'Vale',
  dateOfBirth: '2000-02-29',
  status: 'Inquiry',
  address: '10 Fiction Lane',
};

describe('Patient API', () => {
  it('creates a patient, lists a summary, and returns fresh full details', async () => {
    const id = randomUUID();
    const fields = {
      firstName: 'Mira',
      middleName: '',
      lastName: 'Vale',
      dateOfBirth: '1993-04-17',
      status: 'Inquiry',
      address: '10 Fiction Lane',
    };

    const created = await request(app)
      .post('/api/patients')
      .set('Idempotency-Key', id)
      .send(fields);

    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id, ...fields });

    const stored = await firestore.collection('patients').doc(id).get();
    expect(stored.data()).toEqual({ ...fields, createdAt: expect.any(Timestamp) });

    const list = await request(app).get('/api/patients');
    expect(list.status).toBe(200);
    expect(list.body).toContainEqual({ id, fullName: 'Mira Vale', status: 'Inquiry' });

    const details = await request(app).get(`/api/patients/${id}`);
    expect(details.status).toBe(200);
    expect(details.body).toEqual({ id, ...fields });
  });

  it('returns a JSON 404 for a missing patient and does not create it on PUT', async () => {
    const path = `/api/patients/${randomUUID()}`;
    const updated = await request(app).put(path).send(validFields);
    expect(updated.status).toBe(404);
    expect(updated.body).toEqual({ message: 'Patient not found.' });

    const response = await request(app).get(path);
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Patient not found.' });
  });

  it('lists newest first and breaks timestamp ties by descending document ID', async () => {
    const fixtures = [
      { id: 'seed-order-z', createdAt: Timestamp.fromMillis(1000) },
      { id: 'seed-order-b', createdAt: Timestamp.fromMillis(2000) },
      { id: 'seed-order-a', createdAt: Timestamp.fromMillis(2000) },
    ];
    await Promise.all(fixtures.map(({ id, createdAt }) =>
      firestore.collection('patients').doc(id).create({ ...validFields, createdAt }),
    ));

    const response = await request(app).get('/api/patients');
    expect(response.status).toBe(200);
    expect(response.body.filter((patient: { id: string }) => patient.id.startsWith('seed-order-'))).toEqual([
      { id: 'seed-order-b', fullName: 'Mira Vale', status: 'Inquiry' },
      { id: 'seed-order-a', fullName: 'Mira Vale', status: 'Inquiry' },
      { id: 'seed-order-z', fullName: 'Mira Vale', status: 'Inquiry' },
    ]);
  });

  it('replaces all editable fields on a seeded record and preserves its creation timestamp', async () => {
    const id = 'seed-edit-patient';
    const path = `/api/patients/${id}`;
    const document = firestore.collection('patients').doc(id);
    const createdAt = Timestamp.fromMillis(1000);
    const initial = { ...validFields, middleName: 'June' };
    await document.create({ ...initial, createdAt });

    expect((await request(app).get(path)).body).toEqual({ id, ...initial });

    const firstEdit = {
      firstName: 'Other', middleName: 'Kaye', lastName: 'Story',
      dateOfBirth: '2001-11-03', status: 'Active', address: '42 Example Road',
    };
    const firstResponse = await request(app).put(path).send(firstEdit);
    expect(firstResponse.status).toBe(200);
    expect(firstResponse.body).toEqual({ id, ...firstEdit });

    // A second editor started from the original record and changed only the status and middle name.
    const secondEdit = { ...initial, middleName: '  ', status: 'Churned' };
    const expected = { ...secondEdit, middleName: '' };
    const secondResponse = await request(app).put(path).send(secondEdit);
    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body).toEqual({ id, ...expected });
    expect((await request(app).get(path)).body).toEqual({ id, ...expected });
    expect((await document.get()).data()).toEqual({ ...expected, createdAt });
    const list = await request(app).get('/api/patients');
    expect(list.body).toContainEqual({ id, fullName: 'Mira Vale', status: 'Churned' });
  });

  it('stores one complete edit when two PUT requests overlap', async () => {
    const id = 'seed-concurrent-edit';
    const path = `/api/patients/${id}`;
    const createdAt = Timestamp.fromMillis(1000);
    const document = firestore.collection('patients').doc(id);
    await document.create({ ...validFields, createdAt });

    const firstEdit = { ...validFields, firstName: 'Lina', middleName: 'May', status: 'Active' };
    const secondEdit = { ...validFields, firstName: 'Sam', middleName: '', status: 'Onboarding' };
    const [firstResponse, secondResponse] = await Promise.all([
      request(app).put(path).send(firstEdit),
      request(app).put(path).send(secondEdit),
    ]);
    expect(firstResponse.status).toBe(200);
    expect(firstResponse.body).toEqual({ id, ...firstEdit });
    expect(secondResponse.status).toBe(200);
    expect(secondResponse.body).toEqual({ id, ...secondEdit });

    const details = await request(app).get(path);
    expect([firstResponse.body, secondResponse.body]).toContainEqual(details.body);
    expect((await document.get()).get('createdAt')).toEqual(createdAt);
  });
});

describe.each(['POST', 'PUT'] as const)('%s patient validation', (method) => {
  const existingId = 'seed-put-validation';
  const existingFields = { ...validFields, middleName: 'June' };
  const createdAt = Timestamp.fromMillis(1000);

  beforeAll(async () => {
    if (method === 'PUT') {
      await firestore.collection('patients').doc(existingId).create({ ...existingFields, createdAt });
    }
  });

  function submitPatient(id: string) {
    if (method === 'POST') return request(app).post('/api/patients').set('Idempotency-Key', id);
    return request(app).put(`/api/patients/${id}`);
  }

  it.each([undefined, '  '])('normalizes a missing or blank middle name (%s)', async (middleName) => {
    const id = randomUUID();
    if (method === 'PUT') {
      const created = await request(app).post('/api/patients').set('Idempotency-Key', id)
        .send({ ...validFields, middleName: 'June' });
      expect(created.status).toBe(201);
    }

    const response = await submitPatient(id).send({
      ...validFields, firstName: ' Mira ', lastName: ' Vale ', middleName, address: ' 10 Fiction Lane ',
    });
    expect(response.status).toBe(method === 'POST' ? 201 : 200);
    expect(response.body).toEqual({ id, ...validFields, middleName: '' });
    const details = await request(app).get(`/api/patients/${id}`);
    expect(details.body).toEqual({ id, ...validFields, middleName: '' });
  });

  it.each(['null', '[]', '"patient"', '{', JSON.stringify({ ...validFields, id: 'extra' })])(
    'returns only a general message for a malformed or unsupported body (%s)',
    async (body) => {
      const id = method === 'POST' ? randomUUID() : existingId;
      const response = await submitPatient(id).type('json').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: expect.any(String) });
    },
  );

  it.each([
    ['firstName', '   '], ['lastName', undefined], ['middleName', null], ['address', 42],
    ['dateOfBirth', '1900-02-29'], ['dateOfBirth', '9999-01-01'], ['dateOfBirth', true],
    ['status', 'Pending'],
  ])('returns an inline error for invalid %s (%s)', async (field, value) => {
    const id = method === 'POST' ? randomUUID() : existingId;
    const response = await submitPatient(id).send({ ...validFields, [field]: value });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: expect.any(String), fieldErrors: { [field]: expect.any(String) } });
    const details = await request(app).get(`/api/patients/${id}`);
    if (method === 'POST') {
      expect(details.status).toBe(404);
    } else {
      expect(details.body).toEqual({ id, ...existingFields });
      expect((await firestore.collection('patients').doc(id).get()).get('createdAt')).toEqual(createdAt);
    }
  });
});
