# 02: Validate Patient Input

**What to build:** A care provider can correct invalid fields and complete the create flow without losing input. The same rules are reusable when editing becomes available.

**Blocked by:** [01: Create and View a Patient Record](01-create-and-view-a-patient-record.md).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Validate required fields, allowed statuses, and actual calendar dates. Trim text, reject blank required fields, and normalize a missing or blank middle name to an empty string. Reject invalid runtime types, null, arrays, and unknown fields on the server. Share the server-side normalization rules for create and edit.
- [ ] Preserve date of birth as `YYYY-MM-DD`. Use browser-local today for the picker and client validation and Node.js-local today for authoritative server validation. Preserve local calendar components when converting picker values.
- [ ] Display 400 field errors beside their inputs and message-only errors as general feedback. A validation failure preserves the form and list, restores editing, and gives a corrected create submission a new UUID.
- [ ] Keep the form and all dismissal paths locked during submission, including Cancel, Escape, the close button, and backdrop clicks. Cancel before submission sends no write and leaves the list unchanged.

## Testing requirements

- [ ] Use Vitest to cover calendar conversion in different timezones, today and tomorrow near local midnight, and leap-day boundaries.
- [ ] With Supertest, cover rejected body shapes, unknown or invalid fields, error response shapes, and optional middle-name normalization.
- [ ] With Vue Test Utils, verify inline and general errors, corrected create submissions, and pending-submit controls, including duplicate-submit protection.

References: [MVP specification](../../../AGENTS.md), [ADR 0002](../../../docs/adr/0002-store-date-of-birth-as-a-calendar-date.md).
