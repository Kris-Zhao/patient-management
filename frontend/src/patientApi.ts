import type { Patient, PatientFields, PatientSummary } from '../../shared/patient';

export class PatientApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
  }
}

function readFieldErrors(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const entries = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
  if (entries.length > 0) return Object.fromEntries(entries);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/patients${path}`, options);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') {
      const fieldErrors = 'fieldErrors' in body ? readFieldErrors(body.fieldErrors) : undefined;
      throw new PatientApiError(body.message, response.status, fieldErrors);
    }
    throw new PatientApiError('The patient request failed. Please try again.', response.status);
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

export function getPatient(id: string, signal: AbortSignal): Promise<Patient> {
  return request(`/${encodeURIComponent(id)}`, { signal });
}

export function updatePatient(id: string, fields: PatientFields): Promise<Patient> {
  return request(`/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
}
