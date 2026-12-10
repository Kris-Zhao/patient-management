# 03: Browse and Edit Patient Records

**What to build:** A care provider can browse ordered pages, edit a selected patient in place, and continue from the same page after saving, including when changing the status to Churned.

**Blocked by:** [01: Create and View a Patient Record](01-create-and-view-a-patient-record.md), [02: Validate Patient Input](02-validate-patient-input.md).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Fetch all summaries once per list load, newest first with a deterministic document ID tie-breaker. Use the default PrimeVue paginator with 10 rows per page and no page-size selector. Show appropriate loading, empty, and error states.
- [ ] Provide separate View and Edit actions. On each Edit, fetch the complete patient by ID before prefilling the shared form. Cancel superseded or closed View and Edit requests with native `AbortController`. Only the current dialog's request may update its contents, loading state, or errors.
- [ ] Save all editable fields through `PUT` using the same patient body rules as POST. A missing ID returns `404`. The ID and `createdAt` stay fixed. When complete edits overlap, the last successful write determines the editable fields.
- [ ] After a confirmed edit, replace the summary by ID without moving it or changing the page. After a confirmed create, prepend the summary and return to page one. Close the dialog without refetching the list in either case. Preserve the form, list, and page on failed saves. Ordinary Cancel leaves the list and page unchanged.
- [ ] Keep Churned records visible, viewable, and editable. Allow the four defined statuses without transition restrictions.

## Testing requirements

- [ ] With Supertest and Firestore, verify newest-first ordering and tied timestamps, complete PUT validation, clearing a middle name, preservation of ID and `createdAt`, missing-record handling, and last-write-wins behavior. Use a fixture with a `seed-` ID to verify the same View and Edit endpoints work for seeded records.
- [ ] With real PrimeVue DataTable and Dialog components, verify page boundaries, an empty list, a partial final page, and a create that adds the eleventh record. Verify successful and failed edits on a later page and confirm an edited Churned record remains accessible.
- [ ] Exercise close/reopen with identically named patients and verify the earlier request was aborted. Settle it after the current response and reject it while the current request is pending in a separate case. Verify the stale request cannot change the current contents, loading state, or error.

References: [MVP specification](../../../AGENTS.md), [domain glossary](../../../GLOSSARY.md).
