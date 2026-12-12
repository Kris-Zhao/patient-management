import { FieldPath, FieldValue, type DocumentSnapshot } from 'firebase-admin/firestore';
import { summarizePatient, type Patient, type PatientFields } from '../../shared/patient.js';
import { firestore } from './firestore.js';

const patients = firestore.collection('patients');
// gRPC status codes returned by Firestore.
const firestoreNotFound = 5;
const firestoreAlreadyExists = 6;

function hasFirestoreCode(error: unknown, code: number): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

function readPatient(document: DocumentSnapshot): Patient {
  const { firstName, middleName = '', lastName, dateOfBirth, status, address } = document.data() as PatientFields;
  return { id: document.id, firstName, middleName, lastName, dateOfBirth, status, address };
}

export async function createPatientIfMissing(id: string, fields: PatientFields): Promise<boolean> {
  try {
    await patients.doc(id).create({ ...fields, createdAt: FieldValue.serverTimestamp() });
    return true;
  } catch (error) {
    if (hasFirestoreCode(error, firestoreAlreadyExists)) return false;
    throw error;
  }
}

export async function createPatient(operationId: string, fields: PatientFields): Promise<{ patient: Patient; created: boolean }> {
  const id = operationId.toLowerCase();
  if (id !== operationId) {
    // Earlier versions used the header verbatim. Replays with that key keep the original ID.
    const patient = await getPatient(operationId);
    if (patient) return { patient, created: false };
  }

  const created = await createPatientIfMissing(id, fields);
  if (created) {
    return { patient: { id, ...fields }, created: true };
  }

  const patient = await getPatient(id);
  if (!patient) throw new Error('Could not read the existing patient record.');
  return { patient, created: false };
}

export async function listPatients() {
  const result = await patients.orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'desc').get();
  return result.docs.map((document) => summarizePatient(readPatient(document)));
}

export async function getPatient(id: string): Promise<Patient | null> {
  const document = await patients.doc(id).get();
  return document.exists ? readPatient(document) : null;
}

export async function updatePatient(id: string, fields: PatientFields): Promise<Patient | null> {
  try {
    await patients.doc(id).update({ ...fields });
  } catch (error) {
    if (hasFirestoreCode(error, firestoreNotFound)) return null;
    throw error;
  }
  return { id, ...fields };
}
