import { randomUUID } from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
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
    expect(list.body).toEqual([{ id, fullName: 'Mira Vale', status: 'Inquiry' }]);

    const details = await request(app).get(`/api/patients/${id}`);
    expect(details.status).toBe(200);
    expect(details.body).toEqual({ id, ...fields });
  });

  it('returns a JSON 404 when the patient is missing', async () => {
    const response = await request(app).get(`/api/patients/${randomUUID()}`);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ message: 'Patient not found.' });
  });
});

describe('Create Patient validation', () => {
  it.each(['null', '[]', '"patient"', '{', JSON.stringify({ ...validFields, id: 'extra' })])(
    'returns only a general message for a malformed or unsupported body (%s)',
    async (body) => {
      const response = await request(app).post('/api/patients')
        .set('Idempotency-Key', randomUUID()).type('json').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: expect.any(String) });
    },
  );

  it.each([
    ['firstName', '   '], ['lastName', undefined], ['middleName', null], ['address', 42],
    ['dateOfBirth', '1900-02-29'], ['dateOfBirth', '9999-01-01'], ['dateOfBirth', true],
    ['status', 'Pending'],
  ])('returns an inline error for invalid %s (%s)', async (field, value) => {
    const id = randomUUID();
    const response = await request(app).post('/api/patients')
      .set('Idempotency-Key', id).send({ ...validFields, [field]: value });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: expect.any(String), fieldErrors: { [field]: expect.any(String) } });
    expect((await request(app).get(`/api/patients/${id}`)).status).toBe(404);
  });

  it.each([undefined, '  '])('normalizes a missing or blank middle name (%s)', async (middleName) => {
    const id = randomUUID();
    const response = await request(app).post('/api/patients').set('Idempotency-Key', id).send({
      ...validFields, firstName: ' Mira ', lastName: ' Vale ', middleName, address: ' 10 Fiction Lane ',
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id, ...validFields, middleName: '' });
    const details = await request(app).get(`/api/patients/${id}`);
    expect(details.body).toEqual({ id, ...validFields, middleName: '' });
  });
});
