# 01: Search Patient Records by Full Name

**What to build:** A Care Provider can narrow the Patients table by typing any part of a Full Name, browse the matching records in newest-first order, and keep their place during View, Edit, Create, and list refreshes.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Add a visibly labeled, keyboard-accessible Name Search input above the table using PrimeVue. Start with an empty query. Match Full Name as a case-insensitive contiguous substring after trimming the input. Whitespace-only input behaves like an empty query. Update results as the user types.
- [ ] Keep the complete Patient Summary list, search query, and first-row offset in local Vue refs. Derive matches with `computed`, preserve their original order, and pass the matches to the existing PrimeVue DataTable for pagination at 10 records per page. Changing or clearing the query returns to page 1. Keep the existing columns and patient actions.
- [ ] Show `No patients match your search or filters.` when the loaded list contains records but none match. Preserve the search input. Show `No patients yet.` when the loaded list itself is empty, and retain existing loading and error feedback.
- [ ] On a confirmed Create, including a successful replay, close the dialog and prepend the returned summary to a new complete-list array, deduplicating by patient ID. Preserve the query. If the summary matches, show it first on page 1. Otherwise preserve the visible results and page without a hidden-record notice. A confirmed save requires no list refetch.
- [ ] On a confirmed Edit, close the dialog and replace the summary by ID in a new array at its original position. Recompute matches. Keep the current page when valid, move to the last valid page when necessary, and reset to page 1 when no records match. Do not refetch the list after the save.
- [ ] View and Edit still fetch fresh details by ID, including when names are identical. View, ordinary Cancel, and failed saves preserve the query, results, and page. Keep existing form feedback and retry behavior.
- [ ] Canceling an unconfirmed Create Patient Operation sends one list request. A successful refresh uses the current query, applies the same page rule as Edit, and clears the stale-list warning. A failed refresh preserves results and page and offers `Retry Refresh`, which sends one request per attempt. During a refresh, keep Add Patient and Edit disabled and keep View and pagination available for loaded records.
- [ ] Reuse the existing list API, summary shape, and create replay contract. Keep the implementation local to the frontend with the existing Vue and PrimeVue dependencies.

## Testing requirements

- [ ] Use Vitest and Vue Test Utils with real PrimeVue DataTable and Dialog components and a mocked Patient API. Verify matching through rendered controls, including `  LIN ch  ` matching `Lina Chen`, `chen lina` failing to match, whitespace-only and cleared queries, and a match on a later page of the complete list. Verify ordering, page resets, both empty states, and the absence of requests triggered by typing.
- [ ] From a later search results page, cover matching and nonmatching Creates, dialog closure, first-row placement or page retention, no extra list GET, and successful replay without a duplicate. Cover Edits that retain a row, remove a match while the page stays valid, remove the last row of the last page, and leave zero matches.
- [ ] Verify View, ordinary Cancel, and failed saves preserve search and page. Cover fresh detail requests for same-name records by ID. Verify the existing unconfirmed-create refresh flow with an active query, including one failed request, the warning, one successful manual retry, and page correction only when needed.

See the [feature spec](../spec.md).
