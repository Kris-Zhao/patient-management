import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const mode = process.env.FIRESTORE_MODE ?? 'emulator';
if (mode !== 'emulator' && mode !== 'cloud') {
  throw new Error('FIRESTORE_MODE must be emulator or cloud.');
}

export const isCloudDemo = mode === 'cloud';

function readProjectId(): string {
  const { FIRESTORE_DEMO_PROJECT_ID, FIRESTORE_EMULATOR_HOST, GCLOUD_PROJECT, GOOGLE_CLOUD_PROJECT } = process.env;
  const projectIdPattern = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;

  if (isCloudDemo) {
    if (FIRESTORE_EMULATOR_HOST !== undefined) {
      throw new Error('Remove FIRESTORE_EMULATOR_HOST in cloud mode.');
    }
    const projectId = FIRESTORE_DEMO_PROJECT_ID;
    if (!projectId || !projectIdPattern.test(projectId) || projectId.startsWith('demo-')) {
      throw new Error('Set FIRESTORE_DEMO_PROJECT_ID to the dedicated Google Cloud demo project ID.');
    }
    for (const configuredProject of [GCLOUD_PROJECT, GOOGLE_CLOUD_PROJECT]) {
      if (configuredProject !== undefined && configuredProject !== projectId) {
        throw new Error('GCLOUD_PROJECT and GOOGLE_CLOUD_PROJECT must agree with FIRESTORE_DEMO_PROJECT_ID when set.');
      }
    }
    return projectId;
  }

  if (FIRESTORE_DEMO_PROJECT_ID !== undefined) {
    throw new Error('FIRESTORE_DEMO_PROJECT_ID requires FIRESTORE_MODE=cloud.');
  }
  const emulatorAddress = /^(127\.0\.0\.1|localhost):([0-9]{1,5})$/.exec(FIRESTORE_EMULATOR_HOST ?? '');
  const emulatorPort = Number(emulatorAddress?.[2]);
  if (!emulatorAddress || emulatorPort < 1 || emulatorPort > 65535) {
    throw new Error('Set FIRESTORE_EMULATOR_HOST to a loopback address and a valid port.');
  }
  const projectId = GCLOUD_PROJECT ?? 'demo-patient-management';
  if (!projectId.startsWith('demo-') || !projectIdPattern.test(projectId)) {
    throw new Error('Set GCLOUD_PROJECT to a demo project ID for the local emulator.');
  }
  return projectId;
}

const projectId = readProjectId();
const firebaseApp = initializeApp(isCloudDemo ? { projectId, credential: applicationDefault() } : { projectId });
export const firestore = getFirestore(firebaseApp);
