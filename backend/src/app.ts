import { fileURLToPath } from 'node:url';
import express, { type ErrorRequestHandler } from 'express';
import { isCloudDemo } from './firestore.js';
import { readPatientFields } from './patientInput.js';
import { createPatient, getPatient, listPatients, updatePatient } from './patientRepository.js';

export const app = express();
app.use(express.json());

app.get('/api/patients', async (_request, response) => {
  response.json(await listPatients());
});

app.post('/api/patients', async (request, response) => {
  const id = request.get('Idempotency-Key');
  if (!id || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(id)) {
    response.status(400).json({ message: 'Idempotency-Key must contain a UUID.' });
    return;
  }

  const input = readPatientFields(request.body);
  if ('error' in input) {
    response.status(400).json(input.error);
    return;
  }

  const { patient, created } = await createPatient(id, input.fields);
  response.status(created ? 201 : 200).json(patient);
});

app.get('/api/patients/:id', async (request, response) => {
  const { id } = request.params;
  const patient = id.includes('/') ? null : await getPatient(id);
  if (!patient) {
    response.status(404).json({ message: 'Patient not found.' });
    return;
  }

  response.json(patient);
});

app.put('/api/patients/:id', async (request, response) => {
  const input = readPatientFields(request.body);
  if ('error' in input) {
    response.status(400).json(input.error);
    return;
  }

  const { id } = request.params;
  const patient = id.includes('/') ? null : await updatePatient(id, input.fields);
  if (!patient) {
    response.status(404).json({ message: 'Patient not found.' });
    return;
  }

  response.json(patient);
});

if (isCloudDemo) {
  const frontendBuild = fileURLToPath(new URL('../../../../frontend/dist/', import.meta.url));
  app.use('/api', (_request, response) => {
    response.status(404).json({ message: 'API endpoint not found.' });
  });
  app.use(express.static(frontendBuild));
}

const handleError: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (error instanceof SyntaxError || error instanceof URIError) {
    response.status(400).json({ message: 'The request is malformed.' });
    return;
  }

  response.status(500).json({ message: 'The patient request could not be completed.' });
};
app.use(handleError);
