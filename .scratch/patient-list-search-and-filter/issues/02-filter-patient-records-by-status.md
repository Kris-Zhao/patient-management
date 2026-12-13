# 02: Filter Patient Records by Status

**What to build:** A Care Provider can select a Patient Status on its own or alongside Name Search, then continue working with the filtered list as Patient Records are saved or refreshed.

**Blocked by:** [01: Search Patient Records by Full Name](01-search-patient-records-by-full-name.md).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Add a visibly labeled, keyboard-accessible PrimeVue Status Filter above the table. Default to `All statuses` and offer `Inquiry`, `Onboarding`, `Active`, and `Churned` using the existing Patient Status definitions.
- [ ] Keep the selected status in a local Vue ref and extend the existing computed matches. `All statuses` accepts every status. A specific status requires an exact match. Apply both criteria before pagination, keep newest-first order, and return to page 1 when either criterion changes. Clearing one criterion preserves the other. Keep both controls available when no records match.
- [ ] On confirmed Create or replay, preserve both criteria. A matching summary goes first on page 1. If a summary fails either criterion, it is available in the complete list and the visible results and page stay in place without a hidden-record notice. Continue to deduplicate by ID and close the dialog without another list request.
- [ ] Recompute membership after Edit and after a successful list refresh. Preserve both criteria and the current page when valid. If a page disappears, use the last valid page, or page 1 if there are no matches. Preserve the criteria, results, and page for View, ordinary Cancel, failed saves, and failed refreshes.
- [ ] Editing a record from `Active` to `Churned` removes it from `Active` results. It remains viewable and editable under `All statuses` or `Churned` when its Full Name matches the current query. Hard and soft deletion remain outside the feature scope.
- [ ] Keep filtering and pagination in the frontend and reuse the existing list request, Patient Summary fields, and PrimeVue components.

## Testing requirements

- [ ] Use Vitest and Vue Test Utils with real PrimeVue DataTable and Dialog components and a mocked Patient API. Verify all five choices, combined matching across multiple pages, page 1 on criterion changes, preservation of the other criterion, and the no-match message. Verify filter changes send no requests.
- [ ] Starting on page 2 with `Active` and a name query, verify three confirmed Creates separately. A summary that matches both criteria appears first on page 1. A summary that matches the query but has `Inquiry` status leaves page 2 intact, as does a summary with `Active` status that fails the query. Verify preserved control values, dialog closure, and no list refetch. Adjust criteria to confirm the hidden records are available.
- [ ] Verify a name or status edit can remove a row from the results while retaining a valid page. Cover the final `Active` row on page 3 becoming `Churned` and returning the table to page 2, and cover zero matches resetting the paginator. Open the edited record with View and Edit under the applicable status choices.
- [ ] With both criteria applied, verify a failed refresh retains the rows and page. Verify a successful `Retry Refresh` request keeps the criteria, updates the matching results, and corrects the page if necessary.

See the [feature spec](../spec.md).
