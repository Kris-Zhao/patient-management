import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Patient, PatientFields, PatientSummary } from '../../shared/patient';
import App from './App.vue';
import { createPatient, getPatient, listPatients, PatientApiError, updatePatient } from './patientApi';

vi.mock('./patientApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('./patientApi')>(),
  createPatient: vi.fn(),
  getPatient: vi.fn(),
  listPatients: vi.fn(),
  updatePatient: vi.fn(),
}));

const existingPatient = { id: 'existing-patient', fullName: 'Eli Vale', status: 'Active' } as const;
const fields = {
  firstName: 'Mira',
  middleName: '',
  lastName: 'Vale',
  dateOfBirth: '1993-04-17',
  status: 'Inquiry',
  address: '10 Fiction Lane',
} as const;

function mountApp(stubTransitions = true) {
  return mount(App, {
    attachTo: document.body,
    global: { plugins: [[PrimeVue, { unstyled: true }]], stubs: { transition: stubTransitions } },
  });
}

function nameSearchInput(wrapper: ReturnType<typeof mountApp>) {
  return wrapper.get<HTMLInputElement>('input[type="search"]');
}

function statusFilter(wrapper: ReturnType<typeof mountApp>) {
  return wrapper.get<HTMLElement>('[role="combobox"][aria-labelledby="status-filter-label"]');
}

function button(label: string, scope: ParentNode = document) {
  const match = [...scope.querySelectorAll('button')].find((element) => element.textContent?.trim() === label);
  if (!match) throw new Error(`Could not find button "${label}"`);
  return match;
}

function paginatorButton(label: string) {
  const control = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
  if (!control) throw new Error(`Could not find paginator button "${label}"`);
  return control;
}

function inputField(id: string) {
  const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`);
  if (!input) throw new Error(`Could not find input "${id}"`);
  return input;
}

function fillInput(id: string, value: string) {
  const input = inputField(id);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function patientDialog() {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) throw new Error('Could not find patient dialog');
  return dialog;
}

async function openAddPatient() {
  await flushPromises();
  button('Add Patient').click();
  await flushPromises();
  return patientDialog();
}

async function selectStatus(dialog: HTMLElement, status: Patient['status']) {
  const control = dialog.querySelector<HTMLElement>('[role="combobox"]');
  if (!control) throw new Error('Could not find the form status control');
  await chooseStatus(control, dialog, status);
}

async function selectStatusFilter(wrapper: ReturnType<typeof mountApp>, status: Patient['status'] | 'All statuses') {
  await chooseStatus(statusFilter(wrapper).element, wrapper.get('main').element, status);
}

async function chooseStatus(control: HTMLElement, scope: ParentNode, status: string) {
  control.click();
  await flushPromises();
  const option = [...scope.querySelectorAll<HTMLElement>('[role="option"]')]
    .find((element) => element.textContent === status);
  if (!option) throw new Error(`Could not find ${status} in the status menu`);
  option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await vi.waitFor(() => expect(control.getAttribute('aria-expanded')).toBe('false'));
}

async function fillPatientForm(dialog: HTMLElement, values: PatientFields = fields) {
  fillInput('firstName', values.firstName);
  fillInput('lastName', values.lastName);
  fillInput('dateOfBirth', values.dateOfBirth);
  fillInput('address', values.address);
  await selectStatus(dialog, values.status);
}

function patientSummaries(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `patient-${index + 1}`,
    fullName: `Patient ${index + 1}`,
    status: 'Active' as const,
  }));
}

function visibleNames() {
  return [...document.querySelectorAll('tbody tr td:first-child')]
    .map((cell) => cell.textContent?.trim());
}

function pendingResponse<T>() {
  let resolve!: (response: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    addEventListener() {},
    removeEventListener() {},
  }));
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  document.body.replaceChildren();
});

it.each(['true', 'false'])('shows the shared-data notice only in a public demo build (%s)', async (publicDemo) => {
  vi.stubEnv('VITE_PUBLIC_DEMO', publicDemo);
  vi.mocked(listPatients).mockResolvedValue([]);
  const wrapper = mountApp();
  await flushPromises();

  const notice = 'Public demo. Anyone can view and edit these shared records. Enter fictional information only.';
  if (publicDemo === 'true') {
    expect(wrapper.get('main').text()).toContain(notice);
  } else {
    expect(wrapper.get('main').text()).not.toContain(notice);
  }
  wrapper.unmount();
});

it('opens an empty form and prepends a confirmed create without refetching the list', async () => {
  const newId = '410890ab-474a-4137-9c33-ca732dc78f87';
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(createPatient).mockResolvedValue({ id: newId, ...fields });
  const wrapper = mountApp();

  try {
    const dialog = await openAddPatient();
    expect(dialog.textContent).toContain('Add Patient');
    expect([...dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].map((input) => input.value))
      .toEqual(['', '', '', '', '']);
    expect(dialog.textContent).toContain('Select status');

    await fillPatientForm(dialog);
    expect(dialog.querySelector('[role="combobox"]')?.textContent).toContain('Inquiry');
    expect(dialog.querySelector('form')?.checkValidity()).toBe(true);
    button('Save').click();
    await flushPromises();

    expect(createPatient).toHaveBeenCalledExactlyOnceWith(fields, expect.stringMatching(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    ));
    expect(wrapper.findAll('thead th').map((header) => header.text())).toEqual(['Full Name', 'Status', 'Actions']);
    expect(wrapper.findAll('tbody tr').map((row) => row.find('td').text())).toEqual(['Mira Vale', 'Eli Vale']);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('shows client validation errors beside invalid inputs and allows Cancel without a write', async () => {
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  const wrapper = mountApp();

  try {
    const dialog = await openAddPatient();
    fillInput('firstName', '   ');
    fillInput('dateOfBirth', '9999-01-01');
    button('Save', dialog).click();
    await flushPromises();

    expect(inputField('firstName').parentElement?.textContent).toContain('Enter a first name.');
    expect(inputField('dateOfBirth').parentElement?.textContent).toContain('on or before today.');
    expect(inputField('dateOfBirth').getAttribute('max')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(createPatient).not.toHaveBeenCalled();

    button('Cancel', dialog).click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(createPatient).not.toHaveBeenCalled();
    expect(wrapper.findAll('tbody tr').map((row) => row.get('td').text())).toEqual(['Eli Vale']);
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('updates the date picker limit when the open form crosses local midnight', async () => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date(2024, 11, 31, 23, 59, 59));
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  const wrapper = mountApp();

  try {
    await openAddPatient();
    const dateInput = inputField('dateOfBirth');
    dateInput.focus();
    await flushPromises();
    expect(dateInput.getAttribute('max')).toBe('2024-12-31');

    await vi.advanceTimersByTimeAsync(1000);
    expect(dateInput.getAttribute('max')).toBe('2025-01-01');
  } finally {
    wrapper.unmount();
    vi.useRealTimers();
  }
});

it('shows a server field error inline and uses a new UUID for the corrected submission', async () => {
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(createPatient)
    .mockRejectedValueOnce(new PatientApiError('Correct the highlighted fields.', 400, { address: 'Check the address.' }))
    .mockResolvedValueOnce({ id: 'created-patient', ...fields, address: '12 Fiction Lane' });
  const wrapper = mountApp();

  try {
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();

    expect(inputField('address').parentElement?.textContent).toContain('Check the address.');
    expect(inputField('address').getAttribute('aria-describedby')).toBe('address-error');
    expect(dialog.textContent).not.toContain('Correct the highlighted fields.');
    expect(inputField('address').value).toBe(fields.address);
    expect(inputField('firstName').value).toBe(fields.firstName);
    expect(inputField('address').matches(':disabled')).toBe(false);
    expect(wrapper.findAll('tbody tr').map((row) => row.get('td').text())).toEqual(['Eli Vale']);

    fillInput('address', '12 Fiction Lane');
    button('Save', dialog).click();
    await flushPromises();

    const calls = vi.mocked(createPatient).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[1]).toEqual([{ ...fields, address: '12 Fiction Lane' }, expect.any(String)]);
    expect(calls[1][1]).not.toBe(calls[0][1]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('locks editing and dismissal while saving and restores them after a message-only error', async () => {
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  let rejectSave!: (failure: Error) => void;
  const promise = new Promise<Patient>((_resolve, reject) => { rejectSave = reject; });
  vi.mocked(createPatient).mockReturnValueOnce(promise);
  const wrapper = mountApp(false);

  try {
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    expect(dialog.querySelector('button[aria-label="Close"]')).not.toBeNull();
    button('Save', dialog).click();
    await flushPromises();

    const form = dialog.querySelector('form');
    if (!form) throw new Error('Could not find the patient form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(createPatient).toHaveBeenCalledTimes(1);
    expect([...form.querySelectorAll('input, textarea')].every((input) => input.matches(':disabled'))).toBe(true);
    expect(form.querySelector('[role="combobox"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(button('Save', dialog).disabled).toBe(true);
    expect(button('Cancel', dialog).disabled).toBe(true);
    button('Cancel', dialog).click();
    expect(dialog.querySelector('button[aria-label="Close"]')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    dialog.parentElement?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    dialog.parentElement?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    await flushPromises();
    expect(patientDialog()).toBe(dialog);

    rejectSave(new PatientApiError('The request is malformed.', 400));
    await flushPromises();

    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('The request is malformed.');
    expect(inputField('firstName').value).toBe(fields.firstName);
    expect(inputField('firstName').matches(':disabled')).toBe(false);
    expect(button('Save', dialog).disabled).toBe(false);
    expect(button('Cancel', dialog).disabled).toBe(false);
    expect(wrapper.findAll('tbody tr').map((row) => row.get('td').text())).toEqual(['Eli Vale']);
    document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true }));
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
  } finally {
    wrapper.unmount();
  }
});

it.each([
  { outcome: 'a network failure', failure: new TypeError('Failed to fetch'), alreadyListed: false },
  { outcome: 'a 500 response', failure: new PatientApiError('Could not save patient.', 500), alreadyListed: true },
])('retries the same Create Patient Operation after $outcome', async ({ failure, alreadyListed }) => {
  const operationId = '5a1928c2-7553-4b4c-b1e9-561a73b5c886';
  const uuid = vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce(operationId);
  const summaries = patientSummaries(11);
  if (alreadyListed) summaries[10].id = operationId;
  vi.mocked(listPatients).mockResolvedValue([
    { id: 'eli-stone', fullName: 'Eli Stone', status: 'Active' },
    ...summaries,
  ]);
  const retry = pendingResponse<Patient>();
  vi.mocked(createPatient).mockRejectedValueOnce(failure).mockReturnValueOnce(retry.promise);
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('a');
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Next Page').click();
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    fillInput('firstName', ' Mira ');
    button('Save', dialog).click();
    await flushPromises();

    expect(dialog.textContent).toContain('may already have been saved');
    const inputs = [...dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')];
    expect(inputs.map((input) => input.value)).toEqual([' Mira ', '', 'Vale', '1993-04-17', '10 Fiction Lane']);
    expect(inputs.every((input) => input.matches(':disabled'))).toBe(true);
    const status = dialog.querySelector('[role="combobox"]');
    expect(status?.textContent).toContain('Inquiry');
    expect(status?.getAttribute('aria-disabled')).toBe('true');
    expect(dialog.querySelector('button[type="submit"]')?.textContent).toBe('Retry');
    expect(button('Cancel', dialog).disabled).toBe(false);
    expect(wrapper.get('tbody td').text()).toBe('Patient 11');
    expect(paginatorButton('Next Page').disabled).toBe(true);
    expect(listPatients).toHaveBeenCalledTimes(1);

    button('Retry', dialog).click();
    await flushPromises();
    expect(button('Retry', dialog).disabled).toBe(true);
    expect(button('Cancel', dialog).disabled).toBe(true);
    const [original, repeated] = vi.mocked(createPatient).mock.calls;
    expect(original).toEqual([fields, operationId]);
    expect(repeated).toEqual(original);

    retry.resolve({ id: operationId, ...fields, firstName: 'Lina', status: 'Active' });
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');
    expect(wrapper.get('tbody td').text()).toBe('Lina Vale');
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(wrapper.findAll('tbody tr').map((row) => row.get('td').text()))
      .toEqual(alreadyListed ? ['Patient 10'] : ['Patient 10', 'Patient 11']);
    expect(listPatients).toHaveBeenCalledTimes(1);

    const nextDialog = await openAddPatient();
    expect(inputField('firstName').value).toBe('');
    await fillPatientForm(nextDialog);
    vi.mocked(createPatient).mockResolvedValueOnce({ id: 'new-patient', ...fields });
    button('Save', nextDialog).click();
    await flushPromises();
    expect(vi.mocked(createPatient).mock.calls[2][1]).not.toBe(original[1]);
  } finally {
    uuid.mockRestore();
    wrapper.unmount();
  }
});

it.each([
  { retainedRows: 12, expectedFirstRow: 'Patient 10', previousDisabled: false },
  { retainedRows: 9, expectedFirstRow: 'Mira Vale', previousDisabled: true },
])('refreshes once on Cancel and retries with $retainedRows previous matches', async ({
  retainedRows, expectedFirstRow, previousDisabled,
}) => {
  const summaries = patientSummaries(12);
  const nonmatching = { id: 'eli-stone', fullName: 'Eli Stone', status: 'Active' } as const;
  const refresh = pendingResponse<PatientSummary[]>();
  const retryRefresh = pendingResponse<PatientSummary[]>();
  vi.mocked(listPatients).mockResolvedValueOnce([nonmatching, ...summaries])
    .mockReturnValueOnce(refresh.promise)
    .mockReturnValueOnce(retryRefresh.promise);
  vi.mocked(getPatient).mockResolvedValue({ id: 'patient-11', ...fields });
  vi.mocked(createPatient).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('a');
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Next Page').click();
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();
    expect(dialog.textContent).toContain('may already have been saved');

    button('Cancel', dialog).click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(createPatient).toHaveBeenCalledTimes(1);
    expect(updatePatient).not.toHaveBeenCalled();
    expect(listPatients).toHaveBeenCalledTimes(2);
    expect(button('Add Patient').disabled).toBe(true);
    expect(button('Edit').disabled).toBe(true);
    expect(wrapper.get('tbody td').text()).toBe('Patient 11');

    button('View').click();
    await flushPromises();
    const details = patientDialog();
    expect(getPatient).toHaveBeenCalledWith('patient-11', expect.any(AbortSignal));
    expect(details.textContent).toContain(fields.address);
    button('Close', details).click();
    await flushPromises();
    paginatorButton('Previous Page').click();
    await flushPromises();
    expect(wrapper.get('tbody td').text()).toBe('Patient 1');
    paginatorButton('Next Page').click();
    await flushPromises();

    refresh.reject(new Error('List unavailable'));
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('may be out of date');
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');
    expect(visibleNames()).toEqual(['Patient 11', 'Patient 12']);
    expect(paginatorButton('Previous Page').disabled).toBe(false);
    expect(paginatorButton('Next Page').disabled).toBe(true);
    expect(button('Add Patient').disabled).toBe(false);
    expect(button('Edit').disabled).toBe(false);
    expect(listPatients).toHaveBeenCalledTimes(2);

    button('Retry Refresh').click();
    await flushPromises();
    expect(listPatients).toHaveBeenCalledTimes(3);
    expect(button('Retry Refresh').disabled).toBe(true);
    expect(button('Add Patient').disabled).toBe(true);
    expect(button('Edit').disabled).toBe(true);
    const savedSummary = { id: 'saved-patient', fullName: 'Mira Vale', status: 'Active' } as const;
    const otherStatus = { id: 'lina-vale', fullName: 'Lina Vale', status: 'Inquiry' } as const;
    retryRefresh.resolve([nonmatching, otherStatus, savedSummary, ...summaries.slice(0, retainedRows)]);
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');
    expect(wrapper.get('tbody td').text()).toBe(expectedFirstRow);
    expect(paginatorButton('Previous Page').disabled).toBe(previousDisabled);
    expect(button('Add Patient').disabled).toBe(false);
    expect(button('Edit').disabled).toBe(false);
    paginatorButton('First Page').click();
    await flushPromises();
    expect(wrapper.get('tbody td').text()).toBe('Mira Vale');

    const nextDialog = await openAddPatient();
    expect(inputField('firstName').value).toBe('');
    await fillPatientForm(nextDialog);
    vi.mocked(createPatient).mockResolvedValueOnce({ id: 'another-patient', ...fields });
    button('Save', nextDialog).click();
    await flushPromises();
    const [original, next] = vi.mocked(createPatient).mock.calls;
    expect(next[1]).not.toBe(original[1]);
    expect(listPatients).toHaveBeenCalledTimes(3);
  } finally {
    wrapper.unmount();
  }
});

it('shows an explicit conflict for an unexpected 409 and preserves the entered values', async () => {
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(createPatient).mockRejectedValueOnce(new PatientApiError('The request failed.', 409));
  const wrapper = mountApp();

  try {
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();

    expect(dialog.querySelector('[role="alert"]')?.textContent).toMatch(/conflict/i);
    expect(inputField('firstName').value).toBe(fields.firstName);
    expect(inputField('address').value).toBe(fields.address);
    expect(inputField('firstName').matches(':disabled')).toBe(false);
    expect(button('Save', dialog).disabled).toBe(false);
    expect(wrapper.get('tbody td').text()).toBe('Eli Vale');
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('discards an unconfirmed Create Patient Operation when the page reloads', async () => {
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(createPatient)
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockResolvedValueOnce({ id: 'new-patient', ...fields });
  const beforeReload = mountApp();

  try {
    const dialog = await openAddPatient();
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();
    expect(button('Retry', dialog).disabled).toBe(false);
  } finally {
    beforeReload.unmount();
  }

  const afterReload = mountApp();
  try {
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const dialog = await openAddPatient();
    expect(inputField('firstName').value).toBe('');
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();
    const [original, next] = vi.mocked(createPatient).mock.calls;
    expect(next[1]).not.toBe(original[1]);
    expect(listPatients).toHaveBeenCalledTimes(2);
  } finally {
    afterReload.unmount();
  }
});

it('fetches full details by ID each time View is opened for same-name patients', async () => {
  const first = { id: 'first-mira', fullName: 'Mira Vale', status: 'Inquiry' } as const;
  const second = { id: 'second-mira', fullName: 'Mira Vale', status: 'Active' } as const;
  vi.mocked(listPatients).mockResolvedValue([first, second]);
  vi.mocked(getPatient)
    .mockResolvedValueOnce({ id: first.id, ...fields })
    .mockResolvedValueOnce({ id: second.id, ...fields, status: 'Active', address: '45 Story Road' })
    .mockResolvedValueOnce({ id: first.id, ...fields, address: '12 Fiction Lane' });
  const wrapper = mountApp();

  async function viewRow(index: number) {
    button('View', wrapper.findAll('tbody tr')[index].element).click();
    await flushPromises();
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error('Could not find patient details');
    return dialog;
  }

  try {
    await flushPromises();
    await nameSearchInput(wrapper).setValue('mira');
    const firstDetails = await viewRow(0);
    expect([...firstDetails.querySelectorAll('dd')].map((field) => field.textContent)).toEqual([
      'Mira', 'Not provided', 'Vale', '1993-04-17', 'Inquiry', '10 Fiction Lane',
    ]);
    expect(firstDetails.querySelector('input, textarea')).toBeNull();
    expect(firstDetails.textContent).not.toContain(first.id);
    button('Close', firstDetails).click();
    await flushPromises();

    const secondDetails = await viewRow(1);
    expect(secondDetails.textContent).toContain('45 Story Road');
    button('Close', secondDetails).click();
    await flushPromises();

    expect((await viewRow(0)).textContent).toContain('12 Fiction Lane');
    expect(vi.mocked(getPatient).mock.calls).toEqual([
      [first.id, expect.any(AbortSignal)], [second.id, expect.any(AbortSignal)], [first.id, expect.any(AbortSignal)],
    ]);
  } finally {
    wrapper.unmount();
  }
});

it('prefills the shared form from fresh details and saves a complete edit by ID', async () => {
  const patient = { id: existingPatient.id, ...fields, firstName: 'Eli', middleName: 'June', status: 'Active' } as const;
  const updated = { ...patient, middleName: '' };
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(getPatient).mockResolvedValue(patient);
  vi.mocked(updatePatient).mockResolvedValue(updated);
  const wrapper = mountApp();

  try {
    await flushPromises();
    button('Edit').click();
    await flushPromises();
    const dialog = patientDialog();
    expect(dialog.textContent).toContain('Edit Patient');
    expect(inputField('middleName').value).toBe('June');
    expect(inputField('dateOfBirth').value).toBe('1993-04-17');
    expect(inputField('address').value).toBe('10 Fiction Lane');

    fillInput('middleName', ' ');
    button('Save', dialog).click();
    await flushPromises();

    expect(updatePatient).toHaveBeenCalledWith(existingPatient.id, {
      firstName: 'Eli', middleName: '', lastName: 'Vale', dateOfBirth: '1993-04-17',
      status: 'Active', address: '10 Fiction Lane',
    });
    expect(createPatient).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('keeps the edit form unavailable when the details request fails', async () => {
  const request = pendingResponse<Patient>();
  vi.mocked(listPatients).mockResolvedValue([existingPatient]);
  vi.mocked(getPatient).mockReturnValue(request.promise);
  const wrapper = mountApp();

  try {
    await flushPromises();
    button('Edit').click();
    await flushPromises();
    const dialog = patientDialog();
    expect(dialog.querySelector('[role="status"]')?.textContent).toContain('Loading patient details');
    expect(dialog.querySelector('input, textarea, button[type="submit"]')).toBeNull();

    request.reject(new PatientApiError('Patient not found.', 404));
    await flushPromises();
    expect(dialog.querySelector('[role="alert"]')?.textContent).toContain('Could not load the patient details.');
    expect(dialog.querySelector('input, textarea, button[type="submit"]')).toBeNull();
    button('Cancel', dialog).click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(updatePatient).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
  }
});

it('searches the complete list by Full Name before pagination without fetching again', async () => {
  vi.mocked(listPatients).mockResolvedValue([
    ...patientSummaries(10),
    { id: 'lina-chen', fullName: 'Lina Chen', status: 'Churned' },
    { id: 'lin-chao', fullName: 'Lin Chao', status: 'Active' },
    { id: 'lina-mae-chen', fullName: 'Lina Mae Chen', status: 'Inquiry' },
  ]);
  const wrapper = mountApp();

  try {
    await flushPromises();
    const label = wrapper.get<HTMLLabelElement>('label');
    expect(label.text()).toBe('Name Search');
    const search = nameSearchInput(wrapper);
    expect(label.element.control).toBe(search.element);
    expect(search.element.value).toBe('');
    expect(visibleNames()).toHaveLength(10);
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Lina Chen', 'Lin Chao', 'Lina Mae Chen']);

    await search.setValue('  LIN ch  ');
    expect(visibleNames()).toEqual(['Lina Chen', 'Lin Chao']);
    expect(paginatorButton('Previous Page').disabled).toBe(true);

    await search.setValue('INA CH');
    expect(visibleNames()).toEqual(['Lina Chen']);

    await search.setValue('chen lina');
    expect(wrapper.get('tbody').text()).toBe('No patients match your search or filters.');
    expect(search.element.value).toBe('chen lina');

    await search.setValue('   ');
    expect(visibleNames()).toHaveLength(10);
    expect(visibleNames()[0]).toBe('Patient 1');
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Lina Chen', 'Lin Chao', 'Lina Mae Chen']);

    await search.setValue('');
    expect(visibleNames()).toHaveLength(10);
    expect(visibleNames()[0]).toBe('Patient 1');
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    expect(listPatients).toHaveBeenCalledTimes(1);
    expect(getPatient).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
  }
});

it('combines Name Search and Status Filter before pagination without sending requests', async () => {
  vi.mocked(listPatients).mockResolvedValue([
    { id: 'mira', fullName: 'Mira Patient', status: 'Inquiry' },
    { id: 'nora', fullName: 'Nora Patient', status: 'Onboarding' },
    { id: 'eli', fullName: 'Eli Patient', status: 'Churned' },
    { id: 'lina', fullName: 'Lina Vale', status: 'Active' },
    ...patientSummaries(12),
  ]);
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    const filter = statusFilter(wrapper);
    expect(wrapper.get('#status-filter-label').text()).toBe('Status Filter');
    expect(filter.attributes('tabindex')).toBe('0');
    expect(filter.text()).toBe('All statuses');
    expect(visibleNames().slice(0, 4)).toEqual(['Mira Patient', 'Nora Patient', 'Eli Patient', 'Lina Vale']);
    await search.setValue('patient');
    paginatorButton('Next Page').click();
    await flushPromises();

    await filter.trigger('keydown', { code: 'ArrowDown' });
    expect(wrapper.findAll('[role="option"]').map((option) => option.text()))
      .toEqual(['All statuses', 'Inquiry', 'Onboarding', 'Active', 'Churned']);
    await filter.trigger('keydown', { code: 'ArrowDown' });
    await filter.trigger('keydown', { code: 'Enter' });
    await vi.waitFor(() => expect(filter.attributes('aria-expanded')).toBe('false'));
    expect(filter.text()).toBe('Inquiry');
    expect(visibleNames()).toEqual(['Mira Patient']);
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    expect(search.element.value).toBe('patient');

    await selectStatusFilter(wrapper, 'Onboarding');
    expect(visibleNames()).toEqual(['Nora Patient']);
    await selectStatusFilter(wrapper, 'Churned');
    expect(visibleNames()).toEqual(['Eli Patient']);
    await selectStatusFilter(wrapper, 'Active');
    expect(visibleNames()).toEqual(patientSummaries(10).map((patient) => patient.fullName));
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Patient 11', 'Patient 12']);

    await selectStatusFilter(wrapper, 'All statuses');
    expect(search.element.value).toBe('patient');
    expect(visibleNames().slice(0, 3)).toEqual(['Mira Patient', 'Nora Patient', 'Eli Patient']);
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    expect(paginatorButton('Next Page').disabled).toBe(false);
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Patient 11', 'Patient 12']);

    await search.setValue('');
    expect(filter.text()).toBe('Active');
    expect(visibleNames().slice(0, 2)).toEqual(['Lina Vale', 'Patient 1']);
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    await search.setValue('mira');
    expect(wrapper.get('tbody').text()).toBe('No patients match your search or filters.');
    expect(filter.text()).toBe('Active');
    await selectStatusFilter(wrapper, 'All statuses');
    expect(search.element.value).toBe('mira');
    expect(visibleNames()).toEqual(['Mira Patient']);
    expect(listPatients).toHaveBeenCalledTimes(1);
    expect(getPatient).not.toHaveBeenCalled();
    expect(createPatient).not.toHaveBeenCalled();
    expect(updatePatient).not.toHaveBeenCalled();
  } finally {
    wrapper.unmount();
  }
});

it('uses labeled pagination buttons and page numbers to navigate matching patients', async () => {
  const matches = patientSummaries(22);
  vi.mocked(listPatients).mockResolvedValue([
    { id: 'mira', fullName: 'Mira Patient', status: 'Inquiry' },
    { id: 'lina', fullName: 'Lina Vale', status: 'Active' },
    ...matches,
  ]);
  const wrapper = mountApp();

  try {
    await flushPromises();
    await nameSearchInput(wrapper).setValue('patient');
    await selectStatusFilter(wrapper, 'Active');

    const first = paginatorButton('First Page');
    const previous = paginatorButton('Previous Page');
    const next = paginatorButton('Next Page');
    const last = paginatorButton('Last Page');
    expect([first, previous, next, last].map((control) => control.textContent?.trim()))
      .toEqual(['First', 'Previous', 'Next', 'Last']);
    expect([first.disabled, previous.disabled, next.disabled, last.disabled]).toEqual([true, true, false, false]);
    expect(visibleNames()).toEqual(matches.slice(0, 10).map((patient) => patient.fullName));
    expect(wrapper.get('nav').find('select, [role="combobox"]').exists()).toBe(false);

    next.click();
    await flushPromises();
    expect([first.disabled, previous.disabled, next.disabled, last.disabled]).toEqual([false, false, false, false]);
    expect(paginatorButton('Page 2').getAttribute('aria-current')).toBe('page');
    expect(visibleNames()).toEqual(matches.slice(10, 20).map((patient) => patient.fullName));

    last.click();
    await flushPromises();
    expect([first.disabled, previous.disabled, next.disabled, last.disabled]).toEqual([false, false, true, true]);
    expect(paginatorButton('Page 3').getAttribute('aria-current')).toBe('page');
    expect(visibleNames()).toEqual(['Patient 21', 'Patient 22']);

    previous.click();
    await flushPromises();
    expect(paginatorButton('Page 2').getAttribute('aria-current')).toBe('page');
    expect(visibleNames()).toEqual(matches.slice(10, 20).map((patient) => patient.fullName));

    first.click();
    await flushPromises();
    expect(paginatorButton('Page 1').getAttribute('aria-current')).toBe('page');
    expect(visibleNames()).toEqual(matches.slice(0, 10).map((patient) => patient.fullName));

    paginatorButton('Page 3').click();
    await flushPromises();
    expect(paginatorButton('Page 3').getAttribute('aria-current')).toBe('page');
    expect(visibleNames()).toEqual(['Patient 21', 'Patient 22']);
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('uses the default paginator boundaries for an empty list', async () => {
  vi.mocked(listPatients).mockResolvedValue([]);
  const wrapper = mountApp();

  try {
    expect(button('Add Patient').disabled).toBe(true);
    await flushPromises();
    expect(wrapper.get('tbody').text()).toBe('No patients yet.');
    await nameSearchInput(wrapper).setValue('lina');
    expect(wrapper.get('tbody').text()).toBe('No patients yet.');
    expect(button('Add Patient').disabled).toBe(false);
    for (const label of ['First Page', 'Previous Page', 'Next Page', 'Last Page']) {
      expect(paginatorButton(label).disabled).toBe(true);
    }
    expect(wrapper.get('nav').find('[role="combobox"]').exists()).toBe(false);
  } finally {
    wrapper.unmount();
  }
});

it('shows the list error and restores Add Patient when loading fails', async () => {
  vi.mocked(listPatients).mockRejectedValue(new Error('List unavailable'));
  const wrapper = mountApp();

  try {
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('Could not load patients.');
    expect(wrapper.get('tbody').text()).toBe('Patient list unavailable.');
    expect(button('Add Patient').disabled).toBe(false);
  } finally {
    wrapper.unmount();
  }
});

it('adds an eleventh record to the paginator and returns to page one after creating from page two', async () => {
  vi.mocked(listPatients).mockResolvedValue(patientSummaries(10));
  vi.mocked(createPatient)
    .mockResolvedValueOnce({ id: 'patient-11', ...fields })
    .mockResolvedValueOnce({ id: 'patient-12', ...fields, firstName: 'Lina' });
  const wrapper = mountApp();

  try {
    let dialog = await openAddPatient();
    expect(paginatorButton('Next Page').disabled).toBe(true);
    await fillPatientForm(dialog);
    button('Save', dialog).click();
    await flushPromises();

    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.get('tbody td').text()).toBe('Mira Vale');
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    paginatorButton('Next Page').click();
    await flushPromises();

    expect(wrapper.findAll('tbody tr')).toHaveLength(1);
    expect(wrapper.get('tbody td').text()).toBe('Patient 10');
    expect(paginatorButton('Next Page').disabled).toBe(true);
    expect(paginatorButton('Last Page').disabled).toBe(true);
    expect(paginatorButton('Previous Page').disabled).toBe(false);

    dialog = await openAddPatient();
    await fillPatientForm(dialog);
    fillInput('firstName', 'Lina');
    button('Save', dialog).click();
    await flushPromises();

    expect(wrapper.findAll('tbody tr')).toHaveLength(10);
    expect(wrapper.get('tbody td').text()).toBe('Lina Vale');
    expect(paginatorButton('First Page').disabled).toBe(true);
    expect(paginatorButton('Next Page').disabled).toBe(false);
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it.each([
  { firstName: 'Nora', lastName: 'Patient', status: 'Active', matches: true },
  { firstName: 'Nora', lastName: 'Patient', status: 'Inquiry', matches: false },
  { firstName: 'Mira', lastName: 'Vale', status: 'Active', matches: false },
] as const)('creates $firstName $lastName ($status) from page two with both criteria applied', async ({
  firstName, lastName, status, matches,
}) => {
  vi.mocked(listPatients).mockResolvedValue(patientSummaries(12));
  vi.mocked(createPatient).mockResolvedValueOnce({ ...fields, id: 'new-patient', firstName, lastName, status });
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('patient');
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Next Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Patient 11', 'Patient 12']);

    const form = await openAddPatient();
    await fillPatientForm(form, { ...fields, firstName, lastName, status });
    button('Save', form).click();
    await flushPromises();

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(search.element.value).toBe('patient');
    expect(statusFilter(wrapper).text()).toBe('Active');
    expect(paginatorButton('Previous Page').disabled).toBe(matches);
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);

    if (matches) {
      expect(visibleNames().slice(0, 2)).toEqual(['Nora Patient', 'Patient 1']);
    } else {
      expect(visibleNames()).toEqual(['Patient 11', 'Patient 12']);
      if (status === 'Inquiry') {
        await selectStatusFilter(wrapper, 'Inquiry');
        expect(visibleNames()).toEqual(['Nora Patient']);
      } else {
        await search.setValue('');
        expect(visibleNames().slice(0, 2)).toEqual(['Mira Vale', 'Patient 1']);
      }
    }
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('preserves both criteria and page through View, Cancel, and failed saves, and keeps a matching edit in place', async () => {
  const rowSummaries = patientSummaries(12);
  rowSummaries[10].fullName = 'Mira Vale';
  rowSummaries[11].fullName = 'Mira Vale';
  const patient = { ...fields, id: 'patient-12', status: 'Active' } as const;
  const updated = { ...patient, firstName: 'Lina' };
  vi.mocked(listPatients).mockResolvedValue([
    { id: 'eli-stone', fullName: 'Eli Stone', status: 'Active' },
    ...rowSummaries,
  ]);
  vi.mocked(getPatient).mockResolvedValueOnce(patient).mockResolvedValue(updated);
  vi.mocked(updatePatient)
    .mockRejectedValueOnce(new PatientApiError('Could not save patient.', 500))
    .mockResolvedValueOnce(updated);
  const wrapper = mountApp();

  function visiblePatients() {
    return wrapper.findAll('tbody tr').map((row) => {
      const [name, status] = row.findAll('td');
      return [name.text(), status.text()];
    });
  }

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('a');
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Last Page').click();
    await flushPromises();
    expect(visiblePatients()).toEqual([['Mira Vale', 'Active'], ['Mira Vale', 'Active']]);
    button('Edit', wrapper.findAll('tbody tr')[1].element).click();
    await flushPromises();
    const form = patientDialog();
    fillInput('firstName', 'Lina');
    button('Save', form).click();
    await flushPromises();

    expect(form.textContent).toContain('Could not save patient.');
    expect(inputField('firstName').value).toBe('Lina');
    expect(form.querySelector('[role="combobox"]')?.textContent).toBe('Active');
    expect(visiblePatients()).toEqual([['Mira Vale', 'Active'], ['Mira Vale', 'Active']]);
    expect(paginatorButton('Previous Page').disabled).toBe(false);
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');

    button('Save', form).click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(visiblePatients()).toEqual([['Mira Vale', 'Active'], ['Lina Vale', 'Active']]);
    expect(paginatorButton('Previous Page').disabled).toBe(false);
    expect(updatePatient).toHaveBeenLastCalledWith('patient-12', { ...fields, firstName: 'Lina', status: 'Active' });

    button('View', wrapper.findAll('tbody tr')[1].element).click();
    await flushPromises();
    expect(patientDialog().textContent).toContain('Active');
    button('Close', patientDialog()).click();
    await flushPromises();
    expect(visiblePatients()).toEqual([['Mira Vale', 'Active'], ['Lina Vale', 'Active']]);
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');
    button('Edit', wrapper.findAll('tbody tr')[1].element).click();
    await flushPromises();
    expect(inputField('firstName').value).toBe('Lina');
    expect(patientDialog().querySelector('[role="combobox"]')?.textContent).toBe('Active');
    button('Cancel', patientDialog()).click();
    await flushPromises();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(visiblePatients()).toEqual([['Mira Vale', 'Active'], ['Lina Vale', 'Active']]);
    expect(paginatorButton('Previous Page').disabled).toBe(false);
    expect(search.element.value).toBe('a');
    expect(statusFilter(wrapper).text()).toBe('Active');
    expect(updatePatient).toHaveBeenCalledTimes(2);
    expect(getPatient).toHaveBeenCalledTimes(3);
    expect(vi.mocked(getPatient).mock.calls.map(([id]) => id))
      .toEqual(['patient-12', 'patient-12', 'patient-12']);
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('keeps a valid later page after a name edit and moves back when the last Active row becomes Churned', async () => {
  const first = { ...fields, id: 'patient-21', firstName: 'Patient', lastName: '21', status: 'Active' } as const;
  const second = { ...first, id: 'patient-22', lastName: '22' };
  const churned = { ...second, status: 'Churned' } as const;
  vi.mocked(listPatients).mockResolvedValue(patientSummaries(22));
  vi.mocked(getPatient).mockResolvedValueOnce(first).mockResolvedValueOnce(second).mockResolvedValue(churned);
  vi.mocked(updatePatient)
    .mockResolvedValueOnce({ ...first, firstName: 'Mira' })
    .mockResolvedValueOnce(churned);
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('patient');
    await selectStatusFilter(wrapper, 'Active');
    paginatorButton('Last Page').click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Patient 21', 'Patient 22']);

    button('Edit', wrapper.get('tbody tr').element).click();
    await flushPromises();
    fillInput('firstName', 'Mira');
    button('Save', patientDialog()).click();
    await flushPromises();
    expect(visibleNames()).toEqual(['Patient 22']);
    expect(paginatorButton('Page 3').getAttribute('aria-current')).toBe('page');

    button('Edit').click();
    await flushPromises();
    await selectStatus(patientDialog(), 'Churned');
    button('Save', patientDialog()).click();
    await flushPromises();
    expect(updatePatient).toHaveBeenLastCalledWith('patient-22', {
      ...fields, firstName: 'Patient', lastName: '22', status: 'Churned',
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(visibleNames()).toHaveLength(10);
    expect(visibleNames()[0]).toBe('Patient 11');
    expect(paginatorButton('Page 2').getAttribute('aria-current')).toBe('page');
    expect(paginatorButton('Next Page').disabled).toBe(true);
    expect(search.element.value).toBe('patient');
    expect(statusFilter(wrapper).text()).toBe('Active');

    for (const status of ['Churned', 'All statuses'] as const) {
      await selectStatusFilter(wrapper, status);
      if (status === 'All statuses') {
        paginatorButton('Last Page').click();
        await flushPromises();
      }
      expect(visibleNames()).toContain('Patient 22');
      const row = wrapper.findAll('tbody tr').find((entry) => entry.get('td').text() === 'Patient 22');
      if (!row) throw new Error('Could not find Patient 22');
      button('View', row.element).click();
      await flushPromises();
      expect(getPatient).toHaveBeenLastCalledWith('patient-22', expect.any(AbortSignal));
      expect(patientDialog().textContent).toContain('Churned');
      button('Close', patientDialog()).click();
      await flushPromises();
      button('Edit', row.element).click();
      await flushPromises();
      expect(getPatient).toHaveBeenLastCalledWith('patient-22', expect.any(AbortSignal));
      expect(patientDialog().querySelector('[role="combobox"]')?.textContent).toBe('Churned');
      button('Cancel', patientDialog()).click();
      await flushPromises();
      expect(search.element.value).toBe('patient');
      expect(statusFilter(wrapper).text()).toBe(status);
    }
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it('shows the search empty state when an edit removes the only match', async () => {
  const patient = { id: 'lina-chen', ...fields, firstName: 'Lina', lastName: 'Chen' };
  vi.mocked(listPatients).mockResolvedValue([
    { id: patient.id, fullName: 'Lina Chen', status: patient.status },
    existingPatient,
  ]);
  vi.mocked(getPatient).mockResolvedValue(patient);
  vi.mocked(updatePatient).mockResolvedValue({ ...patient, lastName: 'Reed' });
  const wrapper = mountApp();

  try {
    await flushPromises();
    const search = nameSearchInput(wrapper);
    await search.setValue('chen');
    await selectStatusFilter(wrapper, 'Inquiry');
    expect(visibleNames()).toEqual(['Lina Chen']);
    button('Edit').click();
    await flushPromises();
    fillInput('lastName', 'Reed');
    button('Save', patientDialog()).click();
    await flushPromises();

    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(search.element.value).toBe('chen');
    expect(statusFilter(wrapper).text()).toBe('Inquiry');
    expect(wrapper.get('tbody').text()).toBe('No patients match your search or filters.');
    expect(paginatorButton('Previous Page').disabled).toBe(true);
    expect(paginatorButton('Next Page').disabled).toBe(true);
    expect(listPatients).toHaveBeenCalledTimes(1);
  } finally {
    wrapper.unmount();
  }
});

it.each([
  { action: 'View', dismiss: 'Close', stale: 'resolves' },
  { action: 'View', dismiss: 'Close', stale: 'rejects' },
  { action: 'Edit', dismiss: 'Cancel', stale: 'resolves' },
  { action: 'Edit', dismiss: 'Cancel', stale: 'rejects' },
])('$action ignores a canceled detail request that $stale late', async ({ action, dismiss, stale }) => {
  const oldRequest = pendingResponse<Patient>();
  const currentRequest = pendingResponse<Patient>();
  vi.mocked(listPatients).mockResolvedValue([
    { id: 'first-mira', fullName: 'Mira Vale', status: 'Inquiry' },
    { id: 'second-mira', fullName: 'Mira Vale', status: 'Active' },
  ]);
  vi.mocked(getPatient).mockReturnValueOnce(oldRequest.promise).mockReturnValueOnce(currentRequest.promise);
  const wrapper = mountApp();

  try {
    await flushPromises();
    const [first, second] = wrapper.findAll('tbody tr');
    button(action, first.element).click();
    await flushPromises();
    expect(patientDialog().querySelector('[role="status"]')?.textContent).toContain('Loading patient details');
    const [firstId, firstSignal] = vi.mocked(getPatient).mock.calls[0];
    expect(firstId).toBe('first-mira');
    expect(firstSignal.aborted).toBe(false);

    button(dismiss, patientDialog()).click();
    await flushPromises();
    expect(firstSignal.aborted).toBe(true);
    button(action, second.element).click();
    await flushPromises();
    expect(getPatient).toHaveBeenLastCalledWith('second-mira', expect.any(AbortSignal));

    if (stale === 'rejects') {
      oldRequest.reject(new Error('Old request failed'));
      await flushPromises();
      expect(patientDialog().querySelector('[role="status"]')?.textContent).toContain('Loading patient details');
      expect(patientDialog().querySelector('[role="alert"]')).toBeNull();
    }

    currentRequest.resolve({ ...fields, id: 'second-mira', address: '45 Story Road' });
    await flushPromises();
    if (stale === 'resolves') {
      oldRequest.resolve({ ...fields, id: 'first-mira', address: '10 Fiction Lane' });
      await flushPromises();
    }

    const dialog = patientDialog();
    expect(dialog.querySelector('[role="status"], [role="alert"]')).toBeNull();
    if (action === 'Edit') {
      expect(inputField('address').value).toBe('45 Story Road');
    } else {
      expect(dialog.textContent).toContain('45 Story Road');
      expect(dialog.textContent).not.toContain('10 Fiction Lane');
    }
  } finally {
    wrapper.unmount();
  }
});
