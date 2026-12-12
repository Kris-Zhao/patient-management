import type { Patient } from '../../shared/patient.js';
import { createPatientIfMissing } from './patientRepository.js';

const seedPatients: Patient[] = [
  {
    id: 'seed-mira-vale',
    firstName: 'Mira',
    middleName: '',
    lastName: 'Vale',
    dateOfBirth: '1993-04-17',
    status: 'Inquiry',
    address: '10 Fiction Lane',
  },
  {
    id: 'seed-ellis-brook',
    firstName: 'Ellis',
    middleName: 'June',
    lastName: 'Brook',
    dateOfBirth: '1986-08-24',
    status: 'Onboarding',
    address: '22 Sample Road',
  },
  {
    id: 'seed-nora-reed',
    firstName: 'Nora',
    middleName: '',
    lastName: 'Reed',
    dateOfBirth: '2000-02-29',
    status: 'Active',
    address: '31 Example Avenue',
  },
  {
    id: 'seed-rowan-lane',
    firstName: 'Rowan',
    middleName: '',
    lastName: 'Lane',
    dateOfBirth: '1978-11-06',
    status: 'Churned',
    address: '47 Story Street',
  },
];

try {
  let createdCount = 0;
  for (const { id, ...fields } of seedPatients) {
    if (await createPatientIfMissing(id, fields)) createdCount++;
  }
  console.log(`Created ${createdCount} of ${seedPatients.length} fictional seed records.`);
} catch {
  console.error('Could not seed patient records. Check that the local Firestore Emulator is running.');
  process.exitCode = 1;
}
