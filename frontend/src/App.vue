<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import { patientStatuses, summarizePatient, type Patient, type PatientStatus, type PatientSummary } from '../../shared/patient';
import PatientDetailsDialog from './components/PatientDetailsDialog.vue';
import PatientFormDialog from './components/PatientFormDialog.vue';
import { listPatients } from './patientApi';

const isPublicDemo = import.meta.env.VITE_PUBLIC_DEMO === 'true';
const patients = ref<PatientSummary[]>([]);
const nameSearch = ref('');
const allStatuses = 'All statuses';
const statusOptions = [allStatuses, ...patientStatuses];
const selectedStatus = ref<PatientStatus | typeof allStatuses>(allStatuses);
const loading = ref(true);
const listError = ref<'initial' | 'refresh' | null>(null);
const firstRow = ref(0);
const pageSize = 10;
const dialog = ref<{ mode: 'create' } | { mode: 'view' | 'edit'; id: string } | null>(null);

const nameQuery = computed(() => nameSearch.value.trim().toLowerCase());
const matchingPatients = computed(() => patients.value.filter(matchesListCriteria));

function matchesListCriteria(patient: PatientSummary) {
  const status = selectedStatus.value;
  return (status === allStatuses || patient.status === status) && matchesNameSearch(patient);
}

function matchesNameSearch(patient: PatientSummary) {
  const fullName = patient.fullName.toLowerCase();
  const query = nameQuery.value;
  if (fullName.includes(query)) return true;

  // Allow adjacent name prefixes so "lin ch" also finds "Lina Chen".
  const queryParts = query.split(' ');
  if (queryParts.length === 1 || queryParts.includes('')) return false;

  const nameParts = fullName.split(' ');
  return nameParts.some((_, startIndex) =>
    queryParts.every((queryPart, offset) => {
      const namePart = nameParts[startIndex + offset];
      return namePart !== undefined && namePart.startsWith(queryPart);
    }),
  );
}

watch([nameSearch, selectedStatus], () => {
  firstRow.value = 0;
});

const statusSeverity: Record<PatientStatus, string> = {
  Inquiry: 'info',
  Onboarding: 'warn',
  Active: 'success',
  Churned: 'secondary',
};

async function loadPatients(reason: 'initial' | 'refresh') {
  if (reason === 'refresh' && loading.value) return;

  loading.value = true;
  try {
    patients.value = await listPatients();
    keepPageInRange();
    listError.value = null;
  } catch {
    listError.value = reason;
  } finally {
    loading.value = false;
  }
}

onMounted(() => loadPatients('initial'));

function keepPageInRange() {
  const lastPage = Math.max(0, Math.ceil(matchingPatients.value.length / pageSize) - 1);
  firstRow.value = Math.min(firstRow.value, lastPage * pageSize);
}

function closeForm(unconfirmedCreate: boolean) {
  dialog.value = null;
  if (unconfirmedCreate) void loadPatients('refresh');
}

function addCreatedPatient(patient: Patient) {
  const summary = summarizePatient(patient);
  patients.value = [summary, ...patients.value.filter((entry) => entry.id !== summary.id)];
  if (matchesListCriteria(summary)) {
    firstRow.value = 0;
  } else {
    keepPageInRange();
  }
  dialog.value = null;
}

function replaceEditedPatient(patient: Patient) {
  const summary = summarizePatient(patient);
  patients.value = patients.value.map((entry) => entry.id === summary.id ? summary : entry);
  keepPageInRange();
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
    <h1 class="page-heading">Patients</h1>

    <Message v-if="isPublicDemo" class="public-demo-notice" severity="warn" :closable="false">
      Public demo. Anyone can view and edit these shared records. Enter fictional information only.
    </Message>

    <Message v-if="listError === 'initial'" severity="error" :closable="false">
      Could not load patients. Reload the page to try again.
    </Message>
    <Message v-else-if="listError === 'refresh'" severity="warn" :closable="false">
      <span>Could not refresh patients. The list may be out of date.</span>
      <Button label="Retry Refresh" severity="warn" size="small" text :disabled="loading" @click="loadPatients('refresh')" />
    </Message>

    <div class="patient-list-controls">
      <div class="form-field">
        <label for="nameSearch">Name Search</label>
        <InputText id="nameSearch" v-model="nameSearch" type="search" fluid />
      </div>
      <div class="form-field">
        <label id="status-filter-label" for="status-filter">Status Filter</label>
        <Select
          v-model="selectedStatus"
          input-id="status-filter"
          aria-labelledby="status-filter-label"
          :options="statusOptions"
          append-to="self"
          fluid
        />
      </div>
      <Button
        class="add-patient-button"
        label="Add Patient"
        icon="pi pi-plus"
        :disabled="loading"
        @click="dialog = { mode: 'create' }"
      />
    </div>

    <DataTable
      v-model:first="firstRow"
      :value="matchingPatients"
      :loading="loading && patients.length === 0"
      paginator
      :rows="pageSize"
      data-key="id"
      class="patient-table"
      :table-props="{ 'aria-label': 'Patients' }"
    >
      <template #paginatorfirstpagelinkicon>First</template>
      <template #paginatorprevpagelinkicon>Previous</template>
      <template #paginatornextpagelinkicon>Next</template>
      <template #paginatorlastpagelinkicon>Last</template>
      <template #empty>
        <span v-if="patients.length > 0">No patients match your search or filters.</span>
        <span v-else-if="loading">Loading patients…</span>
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
    @close="closeForm"
    @created="addCreatedPatient"
    @updated="replaceEditedPatient"
  />
  <PatientDetailsDialog :patient-id="dialog?.mode === 'view' ? dialog.id : null" @close="dialog = null" />
</template>
