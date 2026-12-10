# 01: Create and View a Patient Record

**What to build:** A care provider can start the app locally, create a fictional patient record, see it in the list, and open its full details. The record remains available after reloading the page.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Provide the minimum root npm commands and setup instructions to run the Vue frontend, Express backend, and Firestore Emulator. Route frontend `/api` requests through the Vite proxy. Use a demo project and fail safely if the backend lacks emulator configuration.
- [ ] Add Patient opens an empty PrimeVue dialog for the six editable fields. Send the operation UUID in `Idempotency-Key`. On the first write, use that UUID as the Firestore document ID, write with `create()`, generate `createdAt` on the server, and return the complete patient with `201`.
- [ ] Use a PrimeVue DataTable with Full Name, Status, and Actions. The list API exposes only `id`, `fullName`, and `status`. A successful create prepends the returned patient summary and closes the dialog without another list request.
- [ ] View fetches fresh details by ID on every opening. A read-only PrimeVue dialog shows the six patient fields and indicates when the middle name is absent. Patient IDs identify rows and requests and stay out of the displayed details. `createdAt` stays out of all API responses.

## Testing requirements

- [ ] Run Supertest against a temporary Firestore Emulator with empty data, a dedicated port, and a separate demo project. Start and stop it from the backend test command, including when tests fail. Verify `201`, a persisted record with `createdAt`, summary and detail shapes, and `404` for a missing patient.
- [ ] Use Vue Test Utils with real PrimeVue components and a mocked Patient API module. Verify that confirming a create updates the list without refetching and that reopening View fetches details each time by ID, including for identically named records.
- [ ] Smoke-test the local browser flow from create through page reload and View using fictional data.

References: [MVP specification](../../../AGENTS.md), [ADR 0001](../../../docs/adr/0001-use-creation-uuid-as-patient-document-id.md).
