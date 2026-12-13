# Patient List Search, Status Filter, and Pagination

Status: ready-for-agent

## Problem Statement

A Care Provider must page through the Patients table to find a Patient Record by name or status. The pagination controls use arrows that require the Care Provider to infer which buttons move one page and which jump to either end. Once search and filtering are available, a save or refresh can change the results, so the list needs predictable rules for keeping the Care Provider on the right page.

## Solution

Add a labeled Name Search input and Status Filter to the Patients table. Apply both criteria to the complete list of Patient Summaries before pagination, keeping the existing newest-first order. Use the visible button text `First`, `Previous`, `Next`, and `Last` in the existing PrimeVue paginator. Keep 10 records per page and preserve the current criteria during patient operations and list refreshes.

## User Stories

1. As a Care Provider, I want the Patients table to open with an empty search and `All statuses`, so that I can browse the complete list.
2. As a Care Provider, I want to search any part of a Full Name regardless of capitalization, so that I can find a record with the part of the name I remember.
3. As a Care Provider, I want leading and trailing spaces ignored, so that pasting a name with extra spaces still finds a match.
4. As a Care Provider, I want the table to respond as I type, so that I can refine a search without submitting a form.
5. As a Care Provider, I want to choose `All statuses`, `Inquiry`, `Onboarding`, `Active`, or `Churned`, so that I can focus on the records relevant to my work.
6. As a Care Provider, I want search and status to work together, so that I can narrow the list by both criteria.
7. As a Care Provider, I want to clear one criterion while keeping the other, so that I can broaden results without starting over.
8. As a Care Provider, I want a change in either criterion to take me to the first page, so that I see the newest matching records immediately.
9. As a Care Provider, I want to distinguish an empty patient list from an empty search result, so that I know whether adjusting the criteria could help.
10. As a Care Provider, I want clearly labeled navigation buttons and 10 records per page, so that I can move through the results predictably.
11. As a Care Provider, I want to navigate search, filtering, and pagination with a keyboard, so that I can use the same list workflow without a mouse.
12. As a Care Provider, I want to open fresh details for the selected record even when several people have the same name, so that I can distinguish them.
13. As a Care Provider, I want a confirmed new record that matches the current criteria to appear first on page 1, so that I can see the result of my save.
14. As a Care Provider, I want a confirmed new record outside my criteria to leave my current results and page in place, so that I can continue working in that list.
15. As a Care Provider, I want an edit to update the same record and keep my page when it is still valid, so that I can continue from where I was working.
16. As a Care Provider, I want the list to move to the last valid page when an edit removes the final result from my current page, so that I still see matching records.
17. As a Care Provider, I want a record marked `Churned` to remain available for viewing and editing, so that I can maintain it after services end.
18. As a Care Provider, I want ordinary cancellation and failed saves to keep my current results and page, so that an incomplete action does not disrupt my work.
19. As a Care Provider, I want the list to check once when I cancel an unconfirmed Create Patient Operation, so that a record that was saved can appear in the results.
20. As a Care Provider, I want a failed refresh to preserve the list I was using and offer a manual retry, so that I can recover without losing my place.

## Implementation Decisions

### Controls and reactive data flow

- Place a visibly labeled Name Search input and Status Filter above the table. Use existing PrimeVue inputs and selection components. Keep the Full Name, Status, and Actions columns and the existing Add Patient, View, and Edit entry points.
- Keep the complete Patient Summary list, search input, selected status, and first-row offset in local Vue refs. Use a computed list that preserves the source order and pass it to the existing DataTable, which handles pagination.
- Compare the trimmed search string to Full Name as a case-insensitive, contiguous substring. For example, `  LIN ch  ` matches `Lina Chen`, while `chen lina` does not. Whitespace-only input is equivalent to an empty search.
- `All statuses` accepts every Patient Status. A specific status requires an exact match. A record must satisfy both current criteria to appear. Changing either criterion returns the table to page 1 and preserves the other criterion.
- When the successfully loaded list contains records but none match, display `No patients match your search or filters.` and retain both controls. Show `No patients yet.` when the successfully loaded full list is empty. Preserve existing loading and error feedback.

### Pagination

- Use the existing PrimeVue DataTable paginator and replace its four arrow icons with the visible words `First`, `Previous`, `Next`, and `Last`. Keep the built-in page-number controls, accessible button semantics, and navigation boundaries. Retain the fixed page size of 10 and omit a page size selector.
- When an edit or successful refresh changes the matching count, keep the current page if it exists. If it no longer exists, use the last available page. With zero matches, reset to page 1 and show the appropriate empty state.

### Patient actions

| Event | List and pagination behavior |
| --- | --- |
| Confirmed Create, including a successful replay | Close the dialog. Convert the returned Patient Record to a summary, remove any duplicate by ID, and prepend it to the complete list. Keep both criteria. Go to page 1 only if the returned summary matches both criteria. Otherwise preserve the current results and page, with no additional notice about the hidden record. |
| Confirmed Edit | Close the dialog and replace the matching summary in place by ID. Keep both criteria, recompute membership, and apply the page rule above. A record that leaves the results remains in the complete list. |
| View | Fetch fresh details for the selected ID each time. Preserve the list, criteria, and page. Edit also loads fresh details by ID before enabling form edits. |
| Ordinary Cancel or failed save | Preserve the complete list, criteria, and page. Keep the existing form, validation, and retry behavior. |
| Cancel an unconfirmed Create | Close the dialog and issue one request through the existing list API. On success replace the complete list, apply the current criteria and page rule, and clear any stale-list warning. On failure retain the existing results, criteria, and page, and offer `Retry Refresh`. Each manual retry issues one request. |
| Edit a record to `Churned` | The record remains accessible under `All statuses` or `Churned` when its Full Name also matches the current search. |

- Use the current ID-based updates and new array assignments after confirmed saves. Confirmed Create and Edit need no list refetch. Preserve the existing save confirmation and UUID replay rules from ADR 0001.
- During a pending list request, keep existing restrictions on Add Patient and Edit. Records already loaded remain available for View and pagination. A refresh preserves the selected search and status.
- Reuse Vue reactivity, PrimeVue slots, and the current HTTP contract. The existing summaries already contain `id`, `fullName`, and `status`; no new API, schema, database field, dependency, or state management abstraction is required.

## Testing Decisions

- Extend the existing patient-list component tests using Vitest and Vue Test Utils. Mount the real PrimeVue DataTable and Dialog and mock the Patient API. Drive tests through rendered controls and check visible rows, messages, navigation, and requests rather than inspecting refs or computed values.
- Test defaults, case-insensitive substring matching, trimmed and whitespace-only input, each status option, combined criteria, and clearing each criterion independently. Use fixtures spanning multiple pages to verify filtering precedes pagination, preserves newest-first ordering, and returns to page 1 when criteria change. Distinguish zero matches from an empty list.
- Verify the four visible navigation labels and built-in button availability on the first, middle, and last pages. Verify a partial last page, an empty result, and the fixed page size without a selector.
- Starting on a later page, test a matching Create, a Create outside the selected status, and a Create whose status matches but whose name does not. Check first-row placement or preservation of the existing page and rows, continued filter selection, closure of the dialog, and absence of an extra list request. Verify a confirmed replay does not duplicate the ID.
- Test an Edit that keeps a row in place and one that removes a row from the filtered result by changing its name or status. Cover a later page that remains valid, a last page that disappears, and zero remaining matches. Verify a record edited to `Churned` can still be found and opened under the applicable criteria. Preserve ID-based actions for records with identical names.
- Verify View, ordinary Cancel, and failed saves preserve the current criteria, rows, and page. For an unconfirmed Create cancellation, verify a single immediate refresh, warning and retained results on failure, one request per manual retry, warning clearance on success, and page correction only when the current page is invalid.
- Follow the existing tests for the eleventh-record Create, later-page Edit, empty paginator boundaries, same-name View, and refresh after an unconfirmed Create. The existing backend suite continues to cover the API contract and persistence.

## Out of Scope

- Hard deletion, soft deletion, and Patient Duplicate Detection.
- API or Firestore changes, server-side filtering or pagination, and cross-client synchronization.
- Fuzzy, tokenized, or reordered-word search, user-controlled sorting, and configurable page sizes.

## Further Notes

- The baseline is `main` at `b72d5e1`. This feature extends the Patient List Pagination and UI/UX requirements in [AGENTS.md](../../AGENTS.md). It replaces the baseline's default arrow presentation and unconditional return to page 1 after a confirmed Create with the rules above. Search and Status Filter are specifically in scope for this feature.
- ADR 0001 continues to govern Create Patient Operation identity. ADR 0002 continues to govern Date of Birth representation. Use fictional Patient Records in all examples and tests.
