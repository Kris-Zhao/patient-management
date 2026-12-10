import { patientStatuses, type PatientFields } from '../../shared/patient.js';

export function readPatientFields(body: unknown): PatientFields | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const { firstName, middleName = '', lastName, dateOfBirth, status, address } = body as Record<string, unknown>;
  const patientStatus = patientStatuses.find((allowedStatus) => allowedStatus === status);

  if (
    typeof firstName !== 'string' ||
    typeof middleName !== 'string' ||
    typeof lastName !== 'string' ||
    typeof dateOfBirth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
    !patientStatus ||
    typeof address !== 'string'
  ) {
    return null;
  }

  const fields = {
    firstName: firstName.trim(),
    middleName: middleName.trim(),
    lastName: lastName.trim(),
    dateOfBirth,
    status: patientStatus,
    address: address.trim(),
  };
  if (!fields.firstName || !fields.lastName || !fields.address) return null;
  return fields;
}
