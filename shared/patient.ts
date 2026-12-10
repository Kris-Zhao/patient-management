export const patientStatuses = ['Inquiry', 'Onboarding', 'Active', 'Churned'] as const;
export type PatientStatus = (typeof patientStatuses)[number];

export interface PatientFields {
  firstName: string;
  middleName: string;
  lastName: string;
  dateOfBirth: string;
  status: PatientStatus;
  address: string;
}

export interface Patient extends PatientFields {
  id: string;
}

export interface PatientSummary {
  id: string;
  fullName: string;
  status: PatientStatus;
}

export function summarizePatient(patient: Patient): PatientSummary {
  const nameParts = [patient.firstName.trim(), patient.middleName.trim(), patient.lastName.trim()];
  return {
    id: patient.id,
    fullName: nameParts.filter(Boolean).join(' '),
    status: patient.status,
  };
}
