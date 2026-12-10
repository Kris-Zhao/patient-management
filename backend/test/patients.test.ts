import { randomUUID } from 'node:crypto';
import { Timestamp } from 'firebase-admin/firestore';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { firestore } from '../src/firestore.js';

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
