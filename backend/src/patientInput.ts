import type { PatientFields } from '../../shared/patient.js';
import { validatePatientFields, type PatientFieldErrors } from '../../shared/patientValidation.js';

const editableFields = {
  firstName: true,
  middleName: true,
  lastName: true,
  dateOfBirth: true,
  status: true,
  address: true,
} satisfies Record<keyof PatientFields, true>;

type PatientInput = { fields: PatientFields } | { error: { message: string; fieldErrors?: PatientFieldErrors } };

export function readPatientFields(body: unknown): PatientInput {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: { message: 'Patient information must be a JSON object.' } };
  }
  if (Object.keys(body).some((field) => !Object.hasOwn(editableFields, field))) {
    return { error: { message: 'Patient information contains an unknown field.' } };
  }

  const result = validatePatientFields(body);
  if ('fieldErrors' in result) {
    return { error: { message: 'Correct the highlighted patient fields.', fieldErrors: result.fieldErrors } };
  }
  return result;
}
