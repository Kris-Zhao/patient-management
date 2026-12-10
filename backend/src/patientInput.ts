import { patientStatuses, type PatientFields } from '../../shared/patient.js';

export function readPatientFields(body: unknown): PatientFields | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const { firstName, middleName = '', lastName, dateOfBirth, status, address } = body as Record<string, unknown>;
  const patientStatus = patientStatuses.find((allowedStatus) => allowedStatus === status);

  if (
    typeof firstName !== 'string' || !firstName.trim() ||
    typeof middleName !== 'string' ||
    typeof lastName !== 'string' || !lastName.trim() ||
    typeof dateOfBirth !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
    !patientStatus ||
    typeof address !== 'string' || !address.trim()
  ) {
    return null;
  }

  return {
    firstName: firstName.trim(),
    middleName: middleName.trim(),
    lastName: lastName.trim(),
    dateOfBirth,
    status: patientStatus,
    address: address.trim(),
  };
}
