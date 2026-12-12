<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Textarea from 'primevue/textarea';
import { formatCalendarDate } from '../../../shared/dateOfBirth';
import { patientStatuses, type Patient, type PatientFields } from '../../../shared/patient';
import { validatePatientFields, type PatientFieldErrors } from '../../../shared/patientValidation';
import { createPatient, getPatient, PatientApiError, updatePatient } from '../patientApi';

const props = defineProps<{ visible: boolean; patientId: string | null }>();
const emit = defineEmits<{
  close: [unconfirmedCreate: boolean];
  created: [patient: Patient];
  updated: [patient: Patient];
}>();

type FormFields = Omit<PatientFields, 'status'> & { status: PatientFields['status'] | null };

function emptyFields(): FormFields {
  return { firstName: '', middleName: '', lastName: '', dateOfBirth: '', status: null, address: '' };
}

const fields = reactive(emptyFields());
const loading = ref(false);
const loadError = ref(false);
const saving = ref(false);
const unconfirmedCreate = ref<{ operationId: string; fields: PatientFields } | null>(null);
const formLocked = computed(() => saving.value || unconfirmedCreate.value !== null);
const error = ref('');
const fieldErrors = ref<PatientFieldErrors>({});
const maxDateOfBirth = ref('');

watch([() => props.visible, () => props.patientId], async ([open, id], _previous, onCleanup) => {
  unconfirmedCreate.value = null;
  if (!open) return;

  Object.assign(fields, emptyFields());
  loading.value = id !== null;
  loadError.value = false;
  error.value = '';
  fieldErrors.value = {};

  let midnightTimer: number;
  function updateMaxDateOfBirth() {
    const now = new Date();
    maxDateOfBirth.value = formatCalendarDate(now);
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    midnightTimer = window.setTimeout(updateMaxDateOfBirth, midnight.getTime() - now.getTime());
  }
  updateMaxDateOfBirth();
  onCleanup(() => window.clearTimeout(midnightTimer));

  if (id === null) return;

  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());
  try {
    const patient = await getPatient(id, signal);
    if (!signal.aborted) {
      const { firstName, middleName, lastName, dateOfBirth, status, address } = patient;
      Object.assign(fields, { firstName, middleName, lastName, dateOfBirth, status, address });
    }
  } catch {
    if (!signal.aborted) loadError.value = true;
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}, { immediate: true });

function close() {
  if (saving.value) return;
  const wasUnconfirmed = unconfirmedCreate.value !== null;
  unconfirmedCreate.value = null;
  emit('close', wasUnconfirmed);
}

async function save() {
  if (saving.value || loading.value || loadError.value) return;

  error.value = '';
  fieldErrors.value = {};
  const retry = unconfirmedCreate.value;
  const result = retry ? { fields: retry.fields } : validatePatientFields(fields);
  if ('fieldErrors' in result) {
    fieldErrors.value = result.fieldErrors;
    return;
  }

  const patientId = props.patientId;
  const createOperation = patientId === null
    ? (retry ?? { operationId: crypto.randomUUID(), fields: result.fields })
    : null;
  saving.value = true;
  try {
    if (createOperation) {
      const { fields, operationId } = createOperation;
      const patient = await createPatient(fields, operationId);
      emit('created', patient);
    } else if (patientId !== null) {
      const patient = await updatePatient(patientId, result.fields);
      emit('updated', patient);
    }
  } catch (failure) {
    const apiError = failure instanceof PatientApiError ? failure : null;
    if (createOperation && (apiError === null || apiError.status === 500)) {
      unconfirmedCreate.value = createOperation;
      return;
    }

    unconfirmedCreate.value = null;
    if (createOperation && apiError?.status === 409) {
      error.value = 'Could not save the patient because of a conflict.';
    } else if (apiError?.status === 400 && apiError.fieldErrors) {
      fieldErrors.value = apiError.fieldErrors;
    } else {
      error.value = failure instanceof Error ? failure.message : 'Could not save the patient.';
    }
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <Dialog
    :visible="visible"
    modal
    :header="patientId === null ? 'Add Patient' : 'Edit Patient'"
    class="patient-dialog"
    :closable="!formLocked"
    :close-on-escape="!formLocked"
    :dismissable-mask="false"
    @update:visible="close"
  >
    <form class="patient-form" novalidate @submit.prevent="save">
      <p v-if="loading" role="status">Loading patient details…</p>
      <Message v-else-if="loadError" severity="error" :closable="false">
        Could not load the patient details. Close this dialog and try again.
      </Message>
      <Message v-else-if="unconfirmedCreate" severity="warn" :closable="false">
        We could not confirm the save. The patient record may already have been saved.
        Retry the same save or cancel to refresh the patient list.
      </Message>
      <Message v-else-if="error" severity="error" :closable="false">{{ error }}</Message>

      <fieldset v-if="!loading && !loadError" :disabled="formLocked">
        <div class="form-field">
          <label for="firstName">First name</label>
          <InputText
            id="firstName" v-model="fields.firstName" required fluid
            :invalid="!!fieldErrors.firstName"
            :aria-describedby="fieldErrors.firstName ? 'firstName-error' : undefined"
          />
          <small v-if="fieldErrors.firstName" id="firstName-error" class="field-error">{{ fieldErrors.firstName }}</small>
        </div>
        <div class="form-field">
          <label for="middleName">Middle name <span>(optional)</span></label>
          <InputText
            id="middleName" v-model="fields.middleName" fluid
            :invalid="!!fieldErrors.middleName"
            :aria-describedby="fieldErrors.middleName ? 'middleName-error' : undefined"
          />
          <small v-if="fieldErrors.middleName" id="middleName-error" class="field-error">{{ fieldErrors.middleName }}</small>
        </div>
        <div class="form-field">
          <label for="lastName">Last name</label>
          <InputText
            id="lastName" v-model="fields.lastName" required fluid
            :invalid="!!fieldErrors.lastName"
            :aria-describedby="fieldErrors.lastName ? 'lastName-error' : undefined"
          />
          <small v-if="fieldErrors.lastName" id="lastName-error" class="field-error">{{ fieldErrors.lastName }}</small>
        </div>
        <div class="form-field">
          <label for="dateOfBirth">Date of birth</label>
          <InputText
            id="dateOfBirth" v-model="fields.dateOfBirth" type="date" required fluid
            :max="maxDateOfBirth"
            :invalid="!!fieldErrors.dateOfBirth"
            :aria-describedby="fieldErrors.dateOfBirth ? 'dateOfBirth-error' : undefined"
          />
          <small v-if="fieldErrors.dateOfBirth" id="dateOfBirth-error" class="field-error">{{ fieldErrors.dateOfBirth }}</small>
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
            :disabled="formLocked"
            :invalid="!!fieldErrors.status"
            :pt="{ label: { 'aria-describedby': fieldErrors.status ? 'status-error' : undefined, 'aria-required': true } }"
            fluid
          />
          <small v-if="fieldErrors.status" id="status-error" class="field-error">{{ fieldErrors.status }}</small>
        </div>
        <div class="form-field form-field-wide">
          <label for="address">Address</label>
          <Textarea
            id="address" v-model="fields.address" required rows="3" fluid
            :invalid="!!fieldErrors.address"
            :aria-describedby="fieldErrors.address ? 'address-error' : undefined"
          />
          <small v-if="fieldErrors.address" id="address-error" class="field-error">{{ fieldErrors.address }}</small>
        </div>
      </fieldset>

      <div class="dialog-actions">
        <Button type="button" label="Cancel" severity="secondary" outlined :disabled="saving" @click="close" />
        <Button
          v-if="!loading && !loadError" type="submit"
          :label="unconfirmedCreate ? 'Retry' : 'Save'" :loading="saving"
        />
      </div>
    </form>
  </Dialog>
</template>
