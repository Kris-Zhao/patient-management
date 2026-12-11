import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Patient } from '../../shared/patient';
import App from './App.vue';
import { createPatient, getPatient, listPatients, PatientApiError } from './patientApi';

vi.mock('./patientApi', async (importOriginal) => ({
  ...await importOriginal<typeof import('./patientApi')>(),
  createPatient: vi.fn(),
  getPatient: vi.fn(),
  listPatients: vi.fn(),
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

function button(label: string, scope: ParentNode = document) {
  const match = [...scope.querySelectorAll('button')].find((element) => element.textContent?.trim() === label);
  if (!match) throw new Error(`Could not find button "${label}"`);
  return match;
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

function addPatientDialog() {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) throw new Error('Could not find Add Patient dialog');
  return dialog;
}

async function openAddPatient() {
  await flushPromises();
  button('Add Patient').click();
  await flushPromises();
  return addPatientDialog();
}

async function fillPatientForm(dialog: HTMLElement) {
  fillInput('firstName', fields.firstName);
  fillInput('lastName', fields.lastName);
  fillInput('dateOfBirth', fields.dateOfBirth);
  fillInput('address', fields.address);
  dialog.querySelector<HTMLElement>('[role="combobox"]')?.click();
  await flushPromises();
  const option = [...dialog.querySelectorAll<HTMLElement>('[role="option"]')]
    .find((element) => element.textContent === fields.status);
  if (!option) throw new Error('Could not find Inquiry in the status menu');
  option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  await flushPromises();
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
  document.body.replaceChildren();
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
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain('Inquiry');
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
    expect(addPatientDialog()).toBe(dialog);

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
    expect(vi.mocked(getPatient).mock.calls).toEqual([[first.id], [second.id], [first.id]]);
  } finally {
    wrapper.unmount();
  }
});
