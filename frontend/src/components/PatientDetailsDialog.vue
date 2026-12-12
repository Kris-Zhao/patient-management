<script setup lang="ts">
import { ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import type { Patient } from '../../../shared/patient';
import { getPatient } from '../patientApi';

const props = defineProps<{ patientId: string | null }>();
const emit = defineEmits<{ close: [] }>();
const patient = ref<Patient | null>(null);
const loading = ref(false);
const error = ref('');

watch(() => props.patientId, async (id, _previousId, onCleanup) => {
  if (!id) return;

  patient.value = null;
  loading.value = true;
  error.value = '';

  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());
  try {
    const result = await getPatient(id, signal);
    if (!signal.aborted) patient.value = result;
  } catch {
    if (!signal.aborted) error.value = 'Could not load the patient details. Close this dialog and try again.';
  } finally {
    if (!signal.aborted) loading.value = false;
  }
});
</script>

<template>
  <Dialog
    :visible="patientId !== null"
    modal
    header="Patient Details"
    class="patient-dialog"
    @update:visible="emit('close')"
  >
    <p v-if="loading" role="status">Loading patient details…</p>
    <Message v-else-if="error" severity="error" :closable="false">{{ error }}</Message>
    <dl v-else-if="patient" class="patient-details">
      <div>
        <dt>First name</dt>
        <dd>{{ patient.firstName }}</dd>
      </div>
      <div>
        <dt>Middle name</dt>
        <dd>{{ patient.middleName || 'Not provided' }}</dd>
      </div>
      <div>
        <dt>Last name</dt>
        <dd>{{ patient.lastName }}</dd>
      </div>
      <div>
        <dt>Date of birth</dt>
        <dd>{{ patient.dateOfBirth }}</dd>
      </div>
      <div>
        <dt>Status</dt>
        <dd>{{ patient.status }}</dd>
      </div>
      <div class="form-field-wide">
        <dt>Address</dt>
        <dd>{{ patient.address }}</dd>
      </div>
    </dl>

    <div class="dialog-actions">
      <Button label="Close" severity="secondary" outlined @click="emit('close')" />
    </div>
  </Dialog>
</template>
