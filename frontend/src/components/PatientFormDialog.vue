<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Textarea from 'primevue/textarea';
import { patientStatuses, type Patient, type PatientFields } from '../../../shared/patient';
import { createPatient } from '../patientApi';

const visible = defineModel<boolean>('visible', { required: true });
const emit = defineEmits<{
  created: [patient: Patient];
}>();

type FormFields = Omit<PatientFields, 'status'> & { status: PatientFields['status'] | null };

function emptyFields(): FormFields {
  return { firstName: '', middleName: '', lastName: '', dateOfBirth: '', status: null, address: '' };
}

const fields = reactive(emptyFields());
const saving = ref(false);
const error = ref('');

watch(visible, (open) => {
  if (open) {
    Object.assign(fields, emptyFields());
    error.value = '';
  }
});

async function save() {
  if (saving.value) return;

  const { status } = fields;
  if (!status) {
    error.value = 'Select a patient status.';
    return;
  }

  saving.value = true;
  error.value = '';
  try {
    const patient = await createPatient({ ...fields, status }, crypto.randomUUID());
    emit('created', patient);
  } catch (failure) {
    error.value = failure instanceof Error ? failure.message : 'Could not save the patient.';
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Add Patient"
    class="patient-dialog"
    :closable="!saving"
    :close-on-escape="!saving"
  >
    <form class="patient-form" @submit.prevent="save">
      <Message v-if="error" severity="error" :closable="false">{{ error }}</Message>

      <fieldset :disabled="saving">
        <div class="form-field">
          <label for="firstName">First name</label>
          <InputText id="firstName" v-model="fields.firstName" required fluid />
        </div>
        <div class="form-field">
          <label for="middleName">Middle name <span>(optional)</span></label>
          <InputText id="middleName" v-model="fields.middleName" fluid />
        </div>
        <div class="form-field">
          <label for="lastName">Last name</label>
          <InputText id="lastName" v-model="fields.lastName" required fluid />
        </div>
        <div class="form-field">
          <label for="dateOfBirth">Date of birth</label>
          <InputText id="dateOfBirth" v-model="fields.dateOfBirth" type="date" required fluid />
        </div>
        <div class="form-field form-field-wide">
          <label id="status-label" for="status">Status</label>
          <Select
            v-model="fields.status"
            input-id="status"
            aria-labelledby="status-label"
            :options="[...patientStatuses]"
            placeholder="Select status"
            append-to="self"
            :disabled="saving"
            fluid
          />
        </div>
        <div class="form-field form-field-wide">
          <label for="address">Address</label>
          <Textarea id="address" v-model="fields.address" required rows="3" fluid />
        </div>
      </fieldset>

      <div class="dialog-actions">
        <Button type="button" label="Cancel" severity="secondary" outlined :disabled="saving" @click="visible = false" />
        <Button type="submit" label="Save" :loading="saving" />
      </div>
    </form>
  </Dialog>
</template>
