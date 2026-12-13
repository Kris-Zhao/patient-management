# 03: Show Text Labels on Pagination Controls

**What to build:** A Care Provider can navigate the Patients table using four clearly labeled controls for moving a single page or jumping to either end of the results.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Display `First`, `Previous`, `Next`, and `Last` in place of the four arrow icons. Use the existing PrimeVue DataTable paginator slots and retain PrimeVue's native buttons, accessible names, keyboard operation, and disabled states.
- [ ] Keep the built-in page numbers and fixed page size of 10 without a page size selector. Allow navigation to a partial final page. Keep the controls readable at narrow widths.
- [ ] Keep pagination in the frontend. The paginator works with the records supplied to the DataTable by its existing data flow and continues to work when that data is a computed list of matches.

## Testing requirements

- [ ] With Vitest and Vue Test Utils, mount the real PrimeVue DataTable and assert the text is visible on the four corresponding buttons. Use a fixture spanning at least three pages with a partial final page. Verify all four buttons move to the expected page, numbered page buttons still work, and the expected records are rendered.
- [ ] Assert boundary behavior on the first page, an intermediate page, the last page, and an empty dataset. Verify 10 records on a full page and the absence of a page size selector. Preserve the existing accessible names and disabled semantics.

See the [feature spec](../spec.md).
