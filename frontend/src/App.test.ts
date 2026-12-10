import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from './App.vue';
import { createPatient, getPatient, listPatients } from './patientApi';

vi.mock('./patientApi', () => ({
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

function mountApp() {
  return mount(App, {
    attachTo: document.body,
    global: { plugins: [[PrimeVue, { unstyled: true }]] },
  });
}

function button(label: string, scope: ParentNode = document) {
  const match = [...scope.querySelectorAll('button')].find((element) => element.textContent?.trim() === label);
  if (!match) throw new Error(`Could not find button "${label}"`);
  return match;
}

function fillInput(id: string, value: string) {
  const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`);
  if (!input) throw new Error(`Could not find input "${id}"`);
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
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
    await flushPromises();
    button('Add Patient').click();
    await flushPromises();

    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error('Could not find Add Patient dialog');
    expect(dialog.textContent).toContain('Add Patient');
    expect([...dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].map((input) => input.value))
      .toEqual(['', '', '', '', '']);
    expect(dialog.textContent).toContain('Select status');

    fillInput('firstName', fields.firstName);
    fillInput('lastName', fields.lastName);
    fillInput('dateOfBirth', fields.dateOfBirth);
    fillInput('address', fields.address);
    document.querySelector<HTMLElement>('[role="combobox"]')?.click();
    await flushPromises();
    const option = [...dialog.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((element) => element.textContent === 'Inquiry');
    if (!option) throw new Error('Could not find Inquiry in the status menu');
    option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await flushPromises();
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
