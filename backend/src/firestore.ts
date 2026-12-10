import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.GCLOUD_PROJECT ?? 'demo-patient-management';
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

if (!emulatorHost || !/^(127\.0\.0\.1|localhost):\d+$/.test(emulatorHost) || !projectId.startsWith('demo-')) {
  throw new Error('Configure FIRESTORE_EMULATOR_HOST for a local Firestore Emulator and use a demo project ID.');
}

export const firestore = getFirestore(initializeApp({ projectId }));
