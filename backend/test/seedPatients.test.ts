import { exec } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { Timestamp } from 'firebase-admin/firestore';
import request from 'supertest';
import { expect, it } from 'vitest';
import { app } from '../src/app.js';
import { firestore } from '../src/firestore.js';

const run = promisify(exec);
const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

async function runSeed() {
  await run('npm run seed', {
    cwd: repoRoot,
    timeout: 10_000,
  });
}

it('fills missing seed records and preserves existing records and creation timestamps', async () => {
  await runSeed();

  const seeds = [
    { id: 'seed-mira-vale', status: 'Inquiry' },
    { id: 'seed-ellis-brook', status: 'Onboarding' },
    { id: 'seed-nora-reed', status: 'Active' },
    { id: 'seed-rowan-lane', status: 'Churned' },
  ];
  const collection = firestore.collection('patients');
  const documents = seeds.map(({ id }) => collection.doc(id));
  for (const { id, status } of seeds) {
    const details = await request(app).get(`/api/patients/${id}`).expect(200);
    expect(details.body).toMatchObject({ id, status });
  }

  const editedId = 'seed-mira-vale';
  const path = `/api/patients/${editedId}`;
  const original = await collection.doc(editedId).get();
  const editedFields = {
    firstName: 'Mira', middleName: '', lastName: 'Vale',
    dateOfBirth: '1993-04-17', address: '99 Fiction Lane', status: 'Active',
  };
  await request(app).put(path).send(editedFields).expect(200);

  const missingId = 'seed-rowan-lane';
  await collection.doc(missingId).delete();
  await request(app).get(`/api/patients/${missingId}`).expect(404);
  const before = await firestore.getAll(...documents);

  await runSeed();

  await request(app).get(path).expect(200, { id: editedId, ...editedFields });
  await request(app).get(`/api/patients/${missingId}`).expect(200);
  const after = await firestore.getAll(...documents);
  expect(after.find(({ id }) => id === editedId)?.get('createdAt')).toEqual(original.get('createdAt'));
  for (const [index, document] of after.entries()) {
    expect(document.get('createdAt')).toBeInstanceOf(Timestamp);
    const previous = before[index];
    if (previous.exists) {
      expect(document.data()).toEqual(previous.data());
      expect(document.updateTime).toEqual(previous.updateTime);
    }
  }
}, 25_000);
