import { FieldValue, type DocumentSnapshot } from 'firebase-admin/firestore';
import { summarizePatient, type Patient, type PatientFields } from '../../shared/patient.js';
import { firestore } from './firestore.js';

const patients = firestore.collection('patients');

function readPatient(document: DocumentSnapshot): Patient {
  const { firstName, middleName = '', lastName, dateOfBirth, status, address } = document.data() as PatientFields;
  return { id: document.id, firstName, middleName, lastName, dateOfBirth, status, address };
}

export async function createPatient(id: string, fields: PatientFields): Promise<Patient> {
  await patients.doc(id).create({ ...fields, createdAt: FieldValue.serverTimestamp() });
  return { id, ...fields };
}

export async function listPatients() {
  const result = await patients.orderBy('createdAt', 'desc').get();
  return result.docs.map((document) => summarizePatient(readPatient(document)));
}

export async function getPatient(id: string): Promise<Patient | null> {
  const document = await patients.doc(id).get();
  return document.exists ? readPatient(document) : null;
}
