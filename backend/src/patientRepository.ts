import { FieldPath, FieldValue, type DocumentSnapshot } from 'firebase-admin/firestore';
import { summarizePatient, type Patient, type PatientFields } from '../../shared/patient.js';
import { firestore } from './firestore.js';

const patients = firestore.collection('patients');
const firestoreNotFound = 5; // gRPC status for a document that update() cannot find.

function readPatient(document: DocumentSnapshot): Patient {
  const { firstName, middleName = '', lastName, dateOfBirth, status, address } = document.data() as PatientFields;
  return { id: document.id, firstName, middleName, lastName, dateOfBirth, status, address };
}

export async function createPatient(id: string, fields: PatientFields): Promise<Patient> {
  await patients.doc(id).create({ ...fields, createdAt: FieldValue.serverTimestamp() });
  return { id, ...fields };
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
    const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
    if (code === firestoreNotFound) return null;
    throw error;
  }
  return { id, ...fields };
}
