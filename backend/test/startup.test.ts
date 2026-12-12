import { spawnSync } from 'node:child_process';
import { expect, it } from 'vitest';

it.each([
  ['unknown Firestore mode', { FIRESTORE_MODE: 'production' }, 'FIRESTORE_MODE'],
  ['cloud mode without an explicit project', { FIRESTORE_MODE: 'cloud', GCLOUD_PROJECT: 'patient-demo-example' }, 'FIRESTORE_DEMO_PROJECT_ID'],
  ['cloud mode with a local demo project ID', { FIRESTORE_MODE: 'cloud', FIRESTORE_DEMO_PROJECT_ID: 'demo-patient-management' }, 'FIRESTORE_DEMO_PROJECT_ID'],
  ['cloud mode with an emulator host', { FIRESTORE_MODE: 'cloud', FIRESTORE_DEMO_PROJECT_ID: 'patient-demo-example', FIRESTORE_EMULATOR_HOST: '' }, 'FIRESTORE_EMULATOR_HOST'],
  ['cloud mode with a different project', { FIRESTORE_MODE: 'cloud', FIRESTORE_DEMO_PROJECT_ID: 'patient-demo-example', GCLOUD_PROJECT: 'another-project' }, 'GCLOUD_PROJECT'],
  ['local mode with a cloud project setting', { FIRESTORE_DEMO_PROJECT_ID: 'patient-demo-example', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }, 'FIRESTORE_DEMO_PROJECT_ID'],
  ['local mode without an emulator host', {}, 'FIRESTORE_EMULATOR_HOST'],
  ['local mode with a remote emulator host', { FIRESTORE_EMULATOR_HOST: 'example.com:8080' }, 'FIRESTORE_EMULATOR_HOST'],
  ['local mode with an invalid emulator port', { FIRESTORE_EMULATOR_HOST: 'localhost:65536' }, 'FIRESTORE_EMULATOR_HOST'],
  ['local mode with a cloud project ID', { GCLOUD_PROJECT: 'patient-demo-example', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }, 'demo project ID'],
  ['cloud mode without a valid HTTP port', { FIRESTORE_MODE: 'cloud', FIRESTORE_DEMO_PROJECT_ID: 'patient-demo-example', PORT: '0' }, 'PORT'],
] satisfies [string, NodeJS.ProcessEnv, string][])('refuses to start in %s', (_name, settings, expectedError) => {
  const result = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { PATH: process.env.PATH, ...settings },
    encoding: 'utf8',
    timeout: 3000,
  });

  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain(expectedError);
  expect(result.stdout).not.toContain('listening');
});
