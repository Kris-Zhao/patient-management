import { isValidDateOfBirth } from './dateOfBirth.js';
import { patientStatuses, type PatientFields } from './patient.js';

export type PatientFieldErrors = Partial<Record<keyof PatientFields, string>>;

type PatientValidation = { fields: PatientFields } | { fieldErrors: PatientFieldErrors };

function trimText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function validatePatientFields(input: Partial<Record<keyof PatientFields, unknown>>): PatientValidation {
  const firstName = trimText(input.firstName);
  const middleName = trimText(input.middleName);
  const lastName = trimText(input.lastName);
  const dateOfBirth = typeof input.dateOfBirth === 'string' ? input.dateOfBirth : '';
  const status = patientStatuses.find((allowedStatus) => allowedStatus === input.status);
  const address = trimText(input.address);

  const fieldErrors: PatientFieldErrors = {};
  if (!firstName) fieldErrors.firstName = 'Enter a first name.';
  if (input.middleName !== undefined && typeof input.middleName !== 'string') {
    fieldErrors.middleName = 'Enter a middle name as text or leave it blank.';
  }
  if (!lastName) fieldErrors.lastName = 'Enter a last name.';
  if (!isValidDateOfBirth(dateOfBirth)) {
    fieldErrors.dateOfBirth = 'Enter a valid date of birth on or before today.';
  }
  if (!status) fieldErrors.status = 'Select a patient status.';
  if (!address) fieldErrors.address = 'Enter an address.';

  if (!status || Object.keys(fieldErrors).length > 0) return { fieldErrors };
  return { fields: { firstName, middleName, lastName, dateOfBirth, status, address } };
}
