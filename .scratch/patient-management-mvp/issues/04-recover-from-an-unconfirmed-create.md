# 04: Recover from an Unconfirmed Create

**What to build:** When a care provider cannot confirm whether a new record was saved, they can safely retry the same operation or cancel and refresh the list to check the result.

**Blocked by:** [03: Browse and Edit Patient Records](03-browse-and-edit-patient-records.md).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Validate both the POST body and the UUID in `Idempotency-Key`. A missing or invalid key returns `400`. When the document already exists for the UUID, return `200` with the current patient and leave the document and `createdAt` unchanged, even with different valid fields. Different UUIDs represent different operations. Use the existing patient collection and `create()` without a transaction or extra dependencies.
- [ ] On a network failure or `500` during create, present the original input read-only with Retry and Cancel. Retry uses the original body and UUID. A confirmed response closes the dialog, prepends the summary once by ID, and returns to page one without a list GET. Closing the dialog or reloading discards retry data. An unexpected `409` shows a conflict message.
- [ ] Warn that an unconfirmed record may already have been saved. Cancel closes the dialog without undoing the write and immediately makes one list GET through the existing list request. On failure, keep the list and page, show a stale-data warning, and offer Retry Refresh. Each manual retry sends one GET.
- [ ] Disable Add Patient and Edit while a list request is in flight. Keep View and pagination available for loaded records, and restore Add Patient and Edit when the request settles. Keep state local and use a manual refresh flow.

## Testing requirements

- [ ] With Supertest and Firestore, submit the same UUID sequentially and concurrently. Verify exactly one `201`, `200` replays, one record, and unchanged `createdAt`. Cover a replay with changed valid fields, missing or invalid keys, and identical data submitted under different UUIDs.
- [ ] With Vue Test Utils, simulate network and `500` failures, verify the read-only form and preserved later page, and confirm that Retry sends the original payload and UUID. Test success without a list GET, retry-state cleanup, and a simulated `409` response.
- [ ] Verify Cancel sends no write and triggers exactly one GET. Simulate a failed refresh and successful Retry Refresh. Check the warning, preserved page, and control availability during and after refresh.

References: [MVP specification](../../../AGENTS.md), [ADR 0001](../../../docs/adr/0001-use-creation-uuid-as-patient-document-id.md).
