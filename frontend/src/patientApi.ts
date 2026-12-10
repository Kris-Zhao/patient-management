import type { Patient, PatientFields, PatientSummary } from '../../shared/patient';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/patients${path}`, options);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      throw new Error(body.message);
    }
    throw new Error('The patient request failed. Please try again.');
  }
  return response.json();
}

export function listPatients(): Promise<PatientSummary[]> {
  return request('');
}

export function createPatient(fields: PatientFields, operationId: string): Promise<Patient> {
  return request('', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': operationId,
    },
    body: JSON.stringify(fields),
  });
}

export function getPatient(id: string): Promise<Patient> {
  return request(`/${encodeURIComponent(id)}`);
}
