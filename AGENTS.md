# AGENTS.md

## 1. Project Overview

Patient Management is a lightweight web application for care providers built for the Finni Health take-home assignment.

The application is an MVP. Its sole purpose is to allow care providers to create, view, and edit patient information. Prioritize UI/UX, readable code, correctness, and ease of local setup over additional features or architectural complexity.

Use fictional patient data only.

## 2. Functional Requirements

The care provider is the only user role.

- **FR-01 — Create Patient:** Enter patient information, validate it, save it to the database, and provide feedback on the result.
- **FR-02 — View Patient:** Browse the paginated patient list, narrow it by full name and status, and view all fields of an individual patient.
- **FR-03 — Edit Patient:** Load an existing patient's information, allow changes to all patient fields, validate the changes, and persist them.

### Patient Data

| Field | Type | Required |
| --- | --- | --- |
| `firstName` | string | Yes |
| `middleName` | string | No |
| `lastName` | string | Yes |
| `dateOfBirth` | string (YYYY-MM-DD) | Yes |
| `status` | enum | Yes |
| `address` | string | Yes |

Allowed statuses: `Inquiry`, `Onboarding`, `Active`, `Churned`.

Each patient has a unique, immutable Firestore document ID, exposed as `id` in API responses. New API-created patients use the creation operation's lowercase UUID as the document ID, and seeded patients use fixed `seed-` IDs. Every record, including seed records, has an immutable, server-generated `createdAt` Firestore timestamp. Only the backend uses this timestamp.

### Assumptions

- Middle name is optional; other patient fields are required. Normalize missing or blank middle names to an empty string when saving.
- Address is a single free-text field for the MVP.
- Date of birth is a calendar date and cannot be in the future. The date picker and client-side validation use the browser's local date as today. Server-side validation uses the Node.js process's local date as today and is authoritative. Use native JavaScript `Date` and simple TypeScript functions for date handling. See [ADR 0002](docs/adr/0002-store-date-of-birth-as-a-calendar-date.md) for the date representation rationale.
- Local use assumes a trusted care provider. The public demo allows visitors to create, view, and edit shared fictional records without signing in. Authentication and authorization are outside the MVP scope.

### Patient Lifecycle and Record Retention

- Care providers can update a patient's status to `Inquiry`, `Onboarding`, `Active`, or `Churned`.
- `Churned` indicates that a patient is no longer receiving services.
- Patient records must be retained when their status is changed to `Churned`.
- Churned patients remain available for viewing and editing under All statuses or Churned when they match the name search.
- `Churned` must not be treated as logical deletion.
- Hard deletion and soft deletion are outside the scope of this MVP.
- No status transition restrictions are enforced unless explicitly required.

### Patient List Search, Filtering, and Pagination

- Start with an empty Name Search and All statuses. Apply both criteria to the complete list of summaries in the browser, preserving newest-first order. Fetch the summaries through the existing list API.
- Match against `fullName` as the user types. Ignore capitalization and trim leading and trailing whitespace. An empty or whitespace-only query matches every name. Accept contiguous substrings and space-separated prefixes of adjacent name parts in their original order. For example, `  LIN ch  ` and `INA CH` match `Lina Chen`.
- Offer All statuses, Inquiry, Onboarding, Active, and Churned as single-select options. A specific status requires an exact match. Changing or clearing either criterion keeps the other and returns to page one.
- Keep the search text, selected status, and first-row offset in local Vue refs. Pass the computed matching list to the built-in PrimeVue DataTable paginator. Use a fixed page size of 10 with the built-in page numbers and navigation boundaries. Show First, Previous, Next, and Last as visible text on the built-in buttons while retaining their accessible names.
- After an edit or successful list refresh, keep the current page if it is still valid. Move to the last available page if the current page disappears, or page one when there are zero matches.

### Patient List Ordering and State Updates

- Display patients in reverse chronological order of creation (newest first).
- After a confirmed create (201 or 200), convert the returned patient to a summary, prepend it once by ID to the complete local list, and close the dialog. Keep both criteria. Go to page one when the new summary matches both criteria. Otherwise, keep the current page if it is still valid and apply the page rule above if needed.
- After a confirmed edit, replace the summary in place by ID in the complete local list and close the dialog. Keep both criteria, recompute matches, and apply the page rule above.
- Maintain patient summaries in Vue reactive state using `ref()`.
- Update the reactive patient list with a new array after a successful create or edit operation so the DataTable and paginator reflect the changes.
- Do not refetch the entire patient list after a successful create or edit operation.
- Update the list from a save only after the backend confirms it. On failure, keep the dialog open and preserve the entered values. Failed saves, View, and ordinary Cancel preserve the list, search text, status selection, and page. Continue fetching fresh details on every View or Edit action.
- After canceling an unconfirmed create, immediately attempt one refresh through the existing patient list request. Keep both criteria. On success, replace the complete list, apply the page rule above, and clear any stale-list warning. On failure, keep the current results and page, tell the user that the list may be out of date, and offer a Retry Refresh action that repeats the same request. Use one request per attempt, with no automatic retries, polling, or network status listeners.
- Do not implement optimistic updates or real-time synchronization.

## 3. Technology Stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript |
| Frontend | Vue 3 (Composition API and `<script setup>`) |
| Build tool | Vite |
| UI components | PrimeVue |
| UI theme | PrimeVue Aura |
| Icons | PrimeIcons |
| Forms | Vue `reactive()` and `v-model` |
| Client-side validation | Plain TypeScript validation functions |
| HTTP client | Native Fetch API |
| State management | Vue `ref()`, `reactive()`, and `computed()` as needed |
| Backend | Node.js, Express |
| Server-side validation | Plain TypeScript runtime validation functions |
| Database | Cloud Firestore |
| Database access | Firebase Admin SDK (backend only) |
| Local database | Firebase Local Emulator Suite (Firestore Emulator) |
| Testing | Vitest for frontend and backend; Vue Test Utils for component tests; Supertest for HTTP API tests |

Use compatible stable dependency versions and commit the lockfile(s). Do not introduce additional frameworks or dependencies without a concrete need.

Use Vue's built-in reactivity for local state and form management. Do not introduce additional state management, routing, or form management libraries unless explicitly required.

## 4. Architecture

```text
Care Provider
      |
Vue 3 + TypeScript + Vite + PrimeVue
      |
Patient API Module + Fetch API
      |
REST API / JSON
      |
Node.js + Express routes + TypeScript validation functions
      |
Patient Repository + Firebase Admin SDK
      |
Firestore Emulator (development and tests) or Cloud Firestore (public demo)
```

- Keep frontend and backend in separate directories within one repository.
- The frontend must communicate with the backend through HTTP APIs, never directly with Firestore.
- Use a Vite development proxy for `/api` requests to simplify local development.
- Use a dedicated frontend API module to handle HTTP requests, response parsing, and API errors.
- Keep the frontend simple: a patient list component, a reusable create/edit form dialog, a read-only details dialog, and a patient API module. Use local Vue reactive state and small helper functions as needed.
- Keep the backend simple: Express route handlers, plain TypeScript validation functions, a concrete patient repository, and Firebase Admin SDK initialization. Keep HTTP handling, validation, and database access separate without adding unnecessary layers.
- Do not introduce a separate service layer, generic repositories or controllers, dependency injection frameworks, request factories, or complex composables for this MVP. Prefer direct function calls and straightforward data flow.
- Keep Firebase configuration and credentials on the backend. Do not expose secrets to the frontend or commit them to Git.
- Default to emulator mode and require a loopback emulator address and a local demo project ID. Development and automated tests use separate emulator instances and project IDs. Reject invalid or conflicting configuration at startup.
- The public demo runs on Cloud Run. Express serves the built Vue app and the existing REST API from the same HTTPS origin. Cloud Firestore requires explicit cloud mode, a dedicated cloud demo project ID, and an unset emulator host. The Firebase Admin SDK uses Application Default Credentials from the Cloud Run runtime service account. Keep demo data fictional and separate from development and test data. See the [deployment runbook](docs/public-demo.md) for environment settings, access controls, and verification.

## 5. REST API

| Method | Endpoint | Purpose | Success status |
| --- | --- | --- | --- |
| GET | `/api/patients` | List patients | 200 |
| POST | `/api/patients` | Create patient with a request idempotency key | 201 on initial creation, 200 on replay |
| GET | `/api/patients/:id` | View patient details | 200 |
| PUT | `/api/patients/:id` | Update patient information | 200 |

- `GET /api/patients` returns all patient summaries for client-side search, filtering, and pagination. Each summary contains only `id`, `fullName`, and `status`. Query Firestore by `createdAt` descending, then by document ID descending for equal timestamps. Exclude `createdAt` from API responses.
- Use consistent full-name formatting on both the frontend and backend. Trim name fields, omit blank middle names, and join the remaining name parts with a single space. Do not persist a redundant full-name field.
- `GET /api/patients/:id` returns the complete patient record, including `id` and all patient fields. Fetch this endpoint each time View or Edit is selected; do not use the list summary as the detail record.
- Return JSON responses. Error responses use `{ message: string, fieldErrors?: Record<string, string> }`. For a 400 response with validation errors tied to known editable fields, use `fieldErrors` to map each field name to its inline message. For malformed JSON, unknown fields, missing or invalid idempotency keys, 404 responses, and 500 responses, return `message` only. In the form, display field errors next to their inputs and show `message` as a general error when `fieldErrors` is absent.
- Return 400 for invalid input, 404 for a missing patient, and 500 for unexpected server errors.
- Use PUT to update an existing patient. Return 404 if the patient does not exist. Preserve the existing document ID and `createdAt`.
- When multiple edits target the same patient, the last successful Firestore write determines all editable fields. Apply each PUT as a complete edit, without per-field merging or version checks.
- Reuse the same TypeScript validation and normalization function for POST and PUT bodies. Require a non-null, non-array object containing all required editable fields, with valid runtime types and only known editable fields. Normalize an omitted or blank middle name to an empty string.
- Return the created or updated patient on successful writes.
- Trim text fields and reject whitespace-only required values. Validate actual calendar dates and the allowed status values on the server.
- Keep date-of-birth values as YYYY-MM-DD strings throughout the API and database. Preserve calendar dates without timezone conversion.
- Use centralized Express error handling; do not expose stack traces or sensitive internal details to clients.

### Create Patient Request Idempotency

- `POST /api/patients` requires a UUID in the `Idempotency-Key` request header. Return 400 if the header is missing or invalid. The JSON body continues to accept only editable patient fields. PUT does not require an idempotency key.
- For a new operation, normalize the validated UUID to lowercase and use it as the document ID in the existing patient collection. Call Firestore `create()` with the validated patient data and server-generated `createdAt`. The creation path requires no additional collection, transaction, or third-party dependency. See [ADR 0001](docs/adr/0001-use-creation-uuid-as-patient-document-id.md) for the rationale.
- Earlier versions used the key's original casing as the document ID. If the original key matches an existing legacy document ID exactly, return 200 with the current patient and its original ID. Preserve the document and its creation timestamp.
- Return 201 and the created patient on the first successful write. If `create()` reports that the document already exists after validation, return 200 with the current patient and leave the document unchanged, even when the request body differs from the stored fields. A replay does not produce a 409. Distinct UUIDs represent separate operations, including when the patient data is identical.

## 6. UI/UX Requirements

### Patient List

- Use PrimeVue DataTable with exactly three columns: Full Name, Status, and Actions.
- Display the combined full name and a PrimeVue Tag with a meaningful status label. Do not display date of birth, address, or internal patient ID in the table.
- Provide separate View and Edit buttons for each row and an Add Patient button above the table.
- Place a labeled PrimeVue Name Search input and Status Filter select above the table. Keep both controls keyboard accessible and available when there are no matches.
- Show `No patients match your search or filters.` when the loaded list has records but the criteria match none. Show `No patients yet.` when the loaded list is empty. Keep loading and error feedback distinct from these empty states.
- Identify records by their unique patient ID, never by name. Identical names are possible; the care provider can inspect full details to distinguish them.
- While a patient list request is pending, disable Add Patient and Edit so a list response cannot overwrite a confirmed local save. Keep View and pagination available for records already loaded. Restore Add Patient and Edit when the request succeeds or fails.

- Place the built-in paginator below the table and follow the pagination rules in Section 2.

### Patient Details Dialog

- Open a read-only PrimeVue Dialog when View is selected.
- Fetch the complete record via `GET /api/patients/:id` on every opening. Show loading and error states rather than presenting incomplete or stale details.
- For both View and Edit, use the native `AbortController` to cancel the detail request when the dialog closes or a new detail request supersedes it. Allow only the current dialog's request to update its data, loading state, or error state, including when an older request settles after cancellation. Keep request handling explicit and local, using the existing API module and no additional dependencies or request management abstraction.
- Display first name, middle name (if absent, indicate that it is not provided), last name, date of birth, status, and address. Do not display the internal ID.
- Provide a Close action.

### Create and Edit Dialogs

- Use PrimeVue Dialog for both Create and Edit; no dedicated create or detail pages are needed.
- Reuse the same patient form component and validation logic in create and edit modes.
- Manage form values using Vue `reactive()` and bind inputs using `v-model`.
- Use plain TypeScript validation functions for client-side validation and display meaningful inline validation messages next to the corresponding fields.
- Keep client-side validation consistent with backend validation. Server-side validation remains authoritative.
- Do not introduce additional form management libraries.
- Start with an empty form in create mode. In edit mode, fetch the complete record via `GET /api/patients/:id` and prefill the form before allowing edits.
- Provide Save and Cancel actions. Cancel before submission must not persist changes.
- Preserve local calendar components when converting date picker values to and from the date-of-birth API format in Section 5. Use no date-handling library.
- While a save request is pending, prevent duplicate submissions and temporarily disable form editing and dialog dismissal, including Cancel, Escape, the close button, and backdrop clicks. Preserve input on failure and restore the actions appropriate to the outcome.
- Generate a UUID for each new Create Patient operation. Treat a network failure or a 500 create response as an unconfirmed outcome. Show the preserved values in a read-only dialog with Retry and Cancel. Retry sends the original request body and UUID. Keep retry data in the current page's Vue reactive state and discard it when the dialog closes or the page reloads.
- On a 400 validation error, restore editing. Submit corrected create values with a new UUID. If an unexpected 409 arrives, show an explicit conflict message and preserve the entered values.
- Warn the user that the record may already have been saved before they cancel an unconfirmed create. Cancel closes the dialog without undoing the write. Follow the list refresh rule in Section 2.
- Follow the list and dialog update rules in Section 2 after a confirmed save.

### General UI Quality

- Use PrimeVue components for tables, inputs, status selection, date entry, dialogs, and user feedback as appropriate.
- Use the PrimeVue Aura theme to maintain a clean and consistent visual appearance.
- Prefer built-in component functionality over custom implementations when it satisfies the requirements.
- Provide meaningful labels, keyboard-accessible controls, inline validation messages, and a consistent visual hierarchy.
- Handle loading, empty, error, and successful submission states.
- Keep the UI clean, responsive, and suitable for a care provider's workflow. Choose the simplest layout that satisfies the three core requirements.

## 7. Code Quality Guidelines

- Prefer straightforward, idiomatic Vue 3, TypeScript, and Express code.
- Use Vue Composition API and `<script setup>` for frontend components.
- Use strict TypeScript settings and explicit patient/request/response types where useful. Avoid unnecessary `any` and unsafe type assertions.
- Use Vue's built-in reactivity for form management and plain TypeScript functions for validation. Do not introduce a third-party validation or schema library. Use explicit runtime checks, normalization, and clear field-level error messages. TypeScript types alone do not validate incoming HTTP data.
- Use the native Fetch API through a dedicated frontend API module. Keep API calls out of presentational components where practical.
- Use async/await for asynchronous operations and handle failures consistently.
- Keep components and functions focused. Reuse genuinely shared logic without premature abstractions.
- Avoid boilerplate, unnecessary design patterns, and generated code that is difficult to explain.
- Add comments only when they explain a non-obvious decision or behavior.
- Keep frontend and backend validation consistent; server-side validation is authoritative.
- Do not log patient payloads or other unnecessary personal information.

### Code Readability and Simplicity

- Prioritize human readability, clarity, and maintainability over cleverness, brevity, or unnecessary optimization.
- Write code that the project owner and other reviewers can easily read, understand, explain, and modify.
- Prefer explicit, straightforward implementations with clear control flow and descriptive variable and function names.
- Prefer simple language features and familiar programming patterns over advanced syntax when both achieve the same result.
- Avoid deeply nested expressions, nested ternary operators, overly chained operations, complex one-liners, and implicit behavior that makes code difficult to follow.
- Break complex expressions into meaningful intermediate variables or separate steps when doing so improves readability.
- Keep functions and components focused on clear responsibilities without excessive fragmentation.
- Avoid unnecessary abstraction layers, generic utilities, and design patterns that do not solve a concrete problem in this MVP.
- Use comments to explain why a non-obvious decision was made rather than restating what the code does.
- When multiple implementations satisfy the same requirements, prefer the simplest one that is correct, readable, and maintainable.

## 8. Testing and Acceptance Criteria

Prioritize focused tests over broad coverage targets. Verify that:

- A valid patient can be created and retrieved from Firestore.
- With Supertest and the Firestore Emulator, submit the same valid POST body and UUID sequentially and concurrently. Verify that each same-key group yields exactly one 201, with 200 responses returning the same patient ID, one stored document, and an unchanged `createdAt`. Replay a UUID with different valid fields and verify the response returns the current record without changing it. Verify that missing or invalid keys return 400 and that identical patient data submitted under distinct UUIDs creates separate records.
- The list API returns only `id`, `fullName`, and `status` per patient, and the detail API returns all patient fields.
- The table displays only Full Name, Status, and Actions; absent middle names do not produce extra spaces, and each row has View and Edit buttons.
- View opens a read-only dialog and fetches the full record on each opening; all patient fields are displayed.
- In component tests, open one patient's details, close the dialog, and open another patient's details. Verify the older request was aborted. Settle it after the current response to verify it cannot overwrite the displayed data, and reject it while the current request is pending to verify it cannot clear loading or display an error.
- Edit fetches the full record and opens a prefilled form. Create opens the shared form with empty fields. Cancel before submission sends no write request.
- View and Edit target the correct unique ID even when multiple patients have identical names.
- The list API returns patients newest first, including after a browser refresh, and breaks timestamp ties by descending document ID. All records have a server-generated `createdAt` that remains unchanged on edit.
- Confirmed creates prepend the summary once by ID and update the paginator, including when creating an eleventh record. With both criteria active on a later page, verify that a matching create returns to page one and that a create outside either criterion preserves the visible results and page.
- Confirmed edits replace the summary in place by ID. Verify a matching edit keeps the current page and that changing a name or status can remove the row from the results. Cover a page that stays valid, a last page that disappears, and zero remaining matches.
- Successful saves close the dialog without another list GET request. Failed saves preserve form values, list contents, and page position, and provide error feedback. An ordinary Cancel leaves local state unchanged.
- In component tests, cover both a network failure and a 500 create response. Verify the form stays visible and read-only with Retry and Cancel actions and that the list and page are preserved. Retry and verify the same UUID and original request body are sent. On a 200 replay response, verify the dialog closes and the returned patient appears once in the list, without a list refetch. Verify a new creation operation uses a different UUID.
- Verify 400 field errors appear next to the relevant inputs, and message-only errors appear as general feedback. For create validation failures, verify editing resumes and the corrected submission sends a new UUID. Simulate an unexpected 409 to verify the conflict message.
- When canceling an unconfirmed create, verify the user sees that the record may already have been saved, the dialog closes without a write request, and one immediate list GET is sent. If it fails, verify that the existing results, criteria, and page remain visible with a stale-data warning. Verify that Retry Refresh sends one new list GET and that a successful response updates the results, preserves both criteria, corrects the page if needed, and clears the warning.
- While a list refresh is pending, verify Add Patient and Edit are disabled and that the user can still view and paginate the loaded records. Verify Add Patient and Edit become available again after either a successful or failed refresh.
- Verify the default criteria, case-insensitive full-name substrings, adjacent name prefixes, trimmed and whitespace-only input, and exact status matching. Verify that changing or clearing either criterion preserves the other, returns to page one, and sends no list request. Use records across multiple pages to verify combined criteria apply before pagination and preserve newest-first order. Distinguish no matches from an empty patient list.
- Verify that the built-in PrimeVue paginator shows 10 matching patients per page, visible First, Previous, Next, and Last buttons, and numbered page links. Cover disabled controls at the boundaries, partial last pages, and empty results.
- Editing a patient persists changes and displays the updated information. Submit two complete edits based on the same starting record and verify the last successful write determines all editable fields.
- Invalid names, dates, statuses, missing required fields, incorrect runtime field types, non-object request bodies, and unknown fields are rejected by server-side validation.
- Optional middle names are accepted. Missing or blank middle names are stored and returned as an empty string; an existing middle name can be cleared through PUT.
- Full-name formatting is consistent between the list API and local state updates, including whitespace and blank middle names.
- POST and PUT apply the same patient body validation rules. PUT preserves the ID and `createdAt` and never creates a missing patient.
- Date-of-birth values remain unchanged when creating, viewing, and editing across timezones. Test that the local calendar date is accepted and the next local day is rejected near midnight in different timezones. Verify leap-day handling for both a leap year and a non-leap year.
- While saving, duplicate submissions, form edits, Cancel, Escape, the close button, and backdrop dismissal are disabled. A failed save retains the inputs and restores the actions appropriate to its outcome.
- Changing a patient's status to `Churned` preserves the record and allows subsequent viewing and editing under All statuses or Churned when the name matches.
- Missing patient IDs return 404.
- Loading, empty, and error states work correctly.
- Saved data remains available after a page refresh and can be retained across normal emulator restarts using import/export. A page refresh discards any unconfirmed create's retry data, so a subsequent submission uses a new UUID.
- Verify that rerunning the seed command fills in missing seed records and preserves existing records, including their edited values and original `createdAt`. Seeded patients can be viewed and edited through the same API as API-created patients.

Use Vitest for both frontend and backend tests. Use Vue Test Utils for frontend component tests. Use Supertest for HTTP API tests. Cover core API behavior and validation with automated tests. Add focused frontend tests for important form behavior, local state updates, and pagination where practical. Use fictional test data and isolate test data from the local development collection or project.

Mount the real PrimeVue `DataTable` and `Dialog` in component tests that exercise pagination and dialog behavior. Mock the frontend Patient API module to control responses and request timing without starting the backend. Use the Supertest integration suite for real HTTP handling and Firestore writes.

Run the Supertest integration suite against a temporary Firestore Emulator on a dedicated test port with a separate demo project. The backend test command starts the emulator with empty data and stops it after the suite finishes, including when tests fail. Keep test data separate from development seeds and emulator imports and exports.

Run relevant tests, type checks, and builds before considering the MVP complete.

## 9. Local Development and Documentation

- Provide root-level npm scripts for installing or managing dependencies and starting the frontend, backend, and Firestore Emulator with minimal manual steps.
- Use Vite for the frontend development server and production build.
- Document the required Node.js and Java versions, installation steps, startup commands, local URLs, frontend and backend test commands, type-checking commands, and build commands in README.md.
- Document that the backend test command manages its own temporary Firestore Emulator and can run alongside the development emulator.
- Configure Firestore Emulator import/export so local data can survive normal shutdown and restart.
- Provide an optional, repeatable seed command with fictional patients covering all four statuses and including `createdAt` timestamps. Use the fixed `seed-` IDs to create missing seed records and leave existing documents untouched.
- Local backend and seed commands read the checked-in, credential-free [backend/.env.development](backend/.env.development). Local setup requires no manually created environment file.
- Keep the live demo URL in [README.md](README.md). Document cloud environment variables, deployment, and demo verification in the [deployment runbook](docs/public-demo.md).
- Explain key technical decisions, assumptions, trade-offs, and known limitations concisely in README.md, including the summary-only list, client-side name search and status filtering, newest-first pagination, fresh detail requests, local state updates after confirmed saves, and the difficulty of distinguishing identical names without opening details.
- State that the MVP is not production-ready and must not be used with real patient information.

## 10. Out of Scope

Do not implement the following unless explicitly requested:

- Patient deletion (both hard deletion and soft deletion).
- Patient duplicate detection across separate creation operations.
- Authentication, authorization, or multiple user roles.
- Provider accounts or multi-tenant data isolation.
- Server-side search, filtering, or pagination, and user-controlled sorting. FR-02 uses client-side full-name search, single-status filtering, and fixed newest-first pagination.
- Dashboards, analytics, or status statistics.
- Appointments, medical records, billing, or insurance management.
- Audit history, notifications, or real-time synchronization.
- Production deployment, CI/CD infrastructure, or production compliance features. The existing fictional-data Cloud Run demo is part of the project.
- Microservices, caching, message queues, or complex state management libraries.
- Additional frontend state management, routing, form management, HTTP client, or styling libraries and frameworks that are not required by the MVP (e.g., Pinia, Vue Router, VeeValidate, PrimeVue Forms, Axios, or Tailwind CSS).

Complete the three core functional requirements before considering any scope changes. Do not add features simply because a library supports them.

## Language Preferences

- Communicate with the user in Simplified Chinese. Accept mixed Chinese and English input and retain English technical terminology where appropriate.
- Write all project documentation in English, including glossaries, specifications, ADRs, tickets, and README files. Write code comments and commit messages in English.

## Agent skills

### Issue tracker

Read `docs/agents/issue-tracker.md` when creating, finding, or updating local Markdown issues under `.scratch/`.

### Triage labels

Read `docs/agents/triage-labels.md` when assigning or interpreting the default triage labels.

### Domain docs

Read `docs/agents/domain.md` when exploring domain terminology or architectural decisions in this single-context repository.
