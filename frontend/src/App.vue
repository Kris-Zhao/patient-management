<script setup lang="ts">
import { onMounted, ref } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Message from 'primevue/message';
import Tag from 'primevue/tag';
import { summarizePatient, type Patient, type PatientStatus, type PatientSummary } from '../../shared/patient';
import PatientDetailsDialog from './components/PatientDetailsDialog.vue';
import PatientFormDialog from './components/PatientFormDialog.vue';
import { listPatients } from './patientApi';

const patients = ref<PatientSummary[]>([]);
const loading = ref(true);
const listError = ref(false);
const firstRow = ref(0);
const dialog = ref<{ mode: 'create' } | { mode: 'view' | 'edit'; id: string } | null>(null);

const statusSeverity: Record<PatientStatus, string> = {
  Inquiry: 'info',
  Onboarding: 'warn',
  Active: 'success',
  Churned: 'secondary',
};

onMounted(async () => {
  try {
    patients.value = await listPatients();
  } catch {
    listError.value = true;
  } finally {
    loading.value = false;
  }
});

function addCreatedPatient(patient: Patient) {
  patients.value = [summarizePatient(patient), ...patients.value.filter((entry) => entry.id !== patient.id)];
  firstRow.value = 0;
  dialog.value = null;
}

function replaceEditedPatient(patient: Patient) {
  const summary = summarizePatient(patient);
  patients.value = patients.value.map((entry) => entry.id === summary.id ? summary : entry);
  dialog.value = null;
}
</script>

<template>
  <header class="app-header">
    <div class="app-brand">
      <i class="pi pi-heart" aria-hidden="true" />
      Patient Management
    </div>
  </header>

  <main class="patient-page">
    <div class="page-heading">
      <h1>Patients</h1>
      <Button label="Add Patient" icon="pi pi-plus" :disabled="loading" @click="dialog = { mode: 'create' }" />
    </div>

    <Message v-if="listError" severity="error" :closable="false">
      Could not load patients. Reload the page to try again.
    </Message>

    <DataTable
      v-model:first="firstRow"
      :value="patients"
      :loading="loading && patients.length === 0"
      paginator
      :rows="10"
      data-key="id"
      class="patient-table"
      :table-props="{ 'aria-label': 'Patients' }"
    >
      <template #empty>
        <span v-if="loading">Loading patients…</span>
        <span v-else-if="listError">Patient list unavailable.</span>
        <span v-else>No patients yet.</span>
      </template>
      <Column field="fullName" header="Full Name" />
      <Column header="Status">
        <template #body="{ data }: { data: PatientSummary }">
          <Tag :value="data.status" :severity="statusSeverity[data.status]" />
        </template>
      </Column>
      <Column header="Actions">
        <template #body="{ data }: { data: PatientSummary }">
          <div class="row-actions">
            <Button label="View" size="small" severity="secondary" outlined @click="dialog = { mode: 'view', id: data.id }" />
            <Button label="Edit" size="small" severity="secondary" outlined :disabled="loading" @click="dialog = { mode: 'edit', id: data.id }" />
          </div>
        </template>
      </Column>
    </DataTable>
  </main>

  <PatientFormDialog
    :visible="dialog?.mode === 'create' || dialog?.mode === 'edit'"
    :patient-id="dialog?.mode === 'edit' ? dialog.id : null"
    @close="dialog = null"
    @created="addCreatedPatient"
    @updated="replaceEditedPatient"
  />
  <PatientDetailsDialog :patient-id="dialog?.mode === 'view' ? dialog.id : null" @close="dialog = null" />
</template>
