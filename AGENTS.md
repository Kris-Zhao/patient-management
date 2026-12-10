# AGENTS.md

## 1. Project Overview

Build a lightweight Patient Management web application for care providers as a take-home interview assignment.

The application is an MVP. Its sole purpose is to allow care providers to create, view, and edit patient information. Prioritize UI/UX, readable code, correctness, and ease of local setup over additional features or architectural complexity.

Use fictional patient data only.

## 2. Functional Requirements

The care provider is the only user role.

- **FR-01 — Create Patient:** Enter patient information, validate it, save it to the database, and provide feedback on the result.
- **FR-02 — View Patient:** Display a paginated patient list and allow the care provider to view all fields of an individual patient.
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

Each patient has a unique Firestore-generated document ID, exposed as `id` in API responses. The ID is not editable. Each document also stores an immutable, server-generated `createdAt` Firestore timestamp. This is internal metadata, not an editable patient field or a displayed field. Seed records must include it.

### Assumptions

- Middle name is optional; other patient fields are required. Normalize missing or blank middle names to an empty string when saving.
- Address is a single free-text field for the MVP.
- Date of birth is a calendar date, not a timestamp, and cannot be in the future.
- The application is used locally by a trusted care provider. Authentication and authorization are outside the MVP scope.

### Patient Lifecycle and Record Retention

- Care providers can update a patient's status to `Inquiry`, `Onboarding`, `Active`, or `Churned`.
- `Churned` indicates that a patient is no longer receiving services.
- Patient records must be retained when their status is changed to `Churned`.
- Churned patients remain visible in the patient list and can still be viewed and edited.
- `Churned` must not be treated as logical deletion.
- Hard deletion and soft deletion are outside the scope of this MVP.
- No status transition restrictions are enforced unless explicitly required.

### Patient List Pagination

- Implement client-side pagination using PrimeVue DataTable's built-in pagination functionality.
- Maintain the current pagination position using Vue reactive state.
- Use a fixed page size of 10 patients. Do not provide a page size selector.
- Use the default PrimeVue paginator layout and navigation controls. Do not customize page labels, navigation buttons, or empty-list pagination text.
- Use the built-in behavior for empty lists and navigation boundaries.
- Include patients of all statuses, including `Churned`.
- Fetch all patient summaries through the existing list API; do not introduce server-side pagination, cursor parameters, or additional endpoints.
- Keep the paginator synchronized with the patient list after creating or editing a patient.

### Patient List Ordering and State Updates

- Display patients in reverse chronological order of creation (newest first).
- After a successful create operation, convert the returned patient into a summary, prepend it to the local list, navigate to the first page, and close the dialog.
- After a successful edit operation, replace the existing summary by its unique ID without changing its position, preserve the current page, and close the dialog.
- Maintain patient summaries in Vue reactive state using `ref()`.
- Update the reactive patient list with a new array after a successful create or edit operation so the DataTable and paginator reflect the changes.
- Do not refetch the entire patient list after a successful create or edit operation.
- Do not update local state until the backend confirms a successful save. On failure, keep the dialog open, preserve entered values, and leave the list and page unchanged. Cancel also leaves the list and page unchanged.
- View does not change the list or pagination state. Continue fetching fresh details on every View or Edit action.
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
Firestore Emulator
```

- Keep frontend and backend in separate directories within one repository.
- The frontend must communicate with the backend through HTTP APIs, never directly with Firestore.
- Use a Vite development proxy for `/api` requests to simplify local development.
- Use a dedicated frontend API module to handle HTTP requests, response parsing, and API errors.
- Keep the frontend simple: a patient list component, a reusable create/edit form dialog, a read-only details dialog, and a patient API module. Use local Vue reactive state and small helper functions as needed.
- Keep the backend simple: Express route handlers, plain TypeScript validation functions, a concrete patient repository, and Firebase Admin SDK initialization. Keep HTTP handling, validation, and database access separate without adding unnecessary layers.
- Do not introduce a separate service layer, generic repositories or controllers, dependency injection frameworks, request factories, or complex composables for this MVP. Prefer direct function calls and straightforward data flow.
- Keep Firebase configuration and credentials on the backend. Do not expose secrets to the frontend or commit them to Git.
- Default to the local Firestore Emulator using a demo project ID. Fail safely if emulator configuration is missing rather than accidentally connecting to a production database.

## 5. REST API

| Method | Endpoint | Purpose | Success status |
| --- | --- | --- | --- |
| GET | `/api/patients` | List patients | 200 |
| POST | `/api/patients` | Create patient | 201 |
| GET | `/api/patients/:id` | View patient details | 200 |
| PUT | `/api/patients/:id` | Update patient information | 200 |

- `GET /api/patients` returns all patient summaries for client-side pagination. Each summary contains only `id`, `fullName`, and `status`. Query Firestore by `createdAt` descending, with a deterministic document ID tie-breaker for equal timestamps. Generate `createdAt` on the server when creating a record and never change it during edits. Do not accept it from the client or include it in API responses.
- Use consistent full-name formatting on both the frontend and backend. Trim name fields, omit blank middle names, and join the remaining name parts with a single space. Do not persist a redundant full-name field.
- `GET /api/patients/:id` returns the complete patient record, including `id` and all patient fields. Fetch this endpoint each time View or Edit is selected; do not use the list summary as the detail record.
- Return JSON responses and consistent JSON error messages.
- Return 400 for invalid input, 404 for a missing patient, and 500 for unexpected server errors.
- Use PUT to update an existing patient. The request must contain all required editable patient fields; omitted or blank middle names are normalized to an empty string. Accept only known editable fields.
- Reuse the same TypeScript validation and normalization function for create and update requests. Treat the request body as unknown input and check that it is a non-null, non-array object containing only allowed editable fields with valid runtime types before using or persisting it. Preserve the existing document ID and `createdAt` on update. Return 404 if the patient does not exist; do not create a new patient through PUT.
- Return the created or updated patient on successful writes.
- Trim text fields and reject whitespace-only required values. Validate actual calendar dates and the allowed status values on the server.
- Keep date-of-birth values as YYYY-MM-DD strings throughout the API and database. Preserve calendar dates without timezone conversion.
- Use centralized Express error handling; do not expose stack traces or sensitive internal details to clients.

## 6. UI/UX Requirements

### Patient List

- Use PrimeVue DataTable with exactly three columns: Full Name, Status, and Actions.
- Display the combined full name and a PrimeVue Tag with a meaningful status label. Do not display date of birth, address, or internal patient ID in the table.
- Provide separate View and Edit buttons for each row and an Add Patient button above the table.
- Identify records by their unique patient ID, never by name. Identical names are possible; the care provider can inspect full details to distinguish them.

- Use PrimeVue DataTable's built-in paginator below the patient table with a fixed page size of 10.
- Use the default paginator layout, labels, and navigation controls without custom templates. Do not configure a page size selector. Rely on the built-in behavior for empty lists and navigation boundaries.

### Patient Details Dialog

- Open a read-only PrimeVue Dialog when View is selected.
- Fetch the complete record via `GET /api/patients/:id` on every opening. Show loading and error states rather than presenting incomplete or stale details.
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
- When converting between date picker values and YYYY-MM-DD strings, preserve local calendar components rather than using UTC serialization.
- While a save request is pending, prevent duplicate submissions and temporarily disable form editing and dialog dismissal, including Cancel, Escape, the close button, and backdrop clicks. Re-enable normal dialog interaction if saving fails and preserve all entered values.
- After a successful save, update the local patient summaries from the returned patient record and close the dialog. Follow the create/edit ordering and pagination rules in Section 2; do not refetch the list. Keep the dialog open and preserve entered values if saving fails.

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
- The list API returns only `id`, `fullName`, and `status` per patient, and the detail API returns all patient fields.
- The table displays only Full Name, Status, and Actions; absent middle names do not produce extra spaces, and each row has View and Edit buttons.
- View opens a read-only dialog and fetches the full record on each opening; all patient fields are displayed.
- Edit fetches the full record and opens a prefilled form; Create opens the shared form with empty fields. Cancel does not persist changes.
- View and Edit target the correct unique ID even when multiple patients have identical names.
- The list API returns patients newest first, including after a browser refresh. All records have a server-generated `createdAt` that remains unchanged on edit.
- Successful creates prepend the new summary, navigate to page one, and update the paginator (including when creating an eleventh record).
- Successful edits replace the matching summary by ID without moving it or changing the current page.
- Successful saves close the dialog without another list GET request. Failed saves preserve form values, list contents, and page position, and provide error feedback. Cancel leaves local state unchanged.
- Pagination uses a fixed page size of 10 patients, with no page size selector.
- The default PrimeVue paginator displays the correct records for each page, including partial last pages and empty lists. Its built-in navigation respects page boundaries. No custom page report, navigation template, or empty-list pagination text is required.
- Pagination includes `Churned` patients and remains consistent after creating or editing a patient.
- Editing a patient persists changes and displays the updated information.
- Invalid names, dates, statuses, missing required fields, incorrect runtime field types, non-object request bodies, and unknown fields are rejected by server-side validation.
- Optional middle names are accepted. Missing or blank middle names are stored and returned as an empty string; an existing middle name can be cleared through PUT.
- Full-name formatting is consistent between the list API and local state updates, including whitespace and blank middle names.
- POST and PUT apply the same validation rules; PUT requires all required editable fields, preserves the ID and `createdAt`, and never creates a missing patient.
- Date-of-birth values remain unchanged when creating, viewing, and editing across timezones.
- While saving, duplicate submissions, form edits, Cancel, Escape, the close button, and backdrop dismissal are disabled; a failed save restores normal interaction and retains input.
- Changing a patient's status to `Churned` preserves the record, keeps it visible in the patient list, and allows subsequent viewing and editing.
- Missing patient IDs return 404.
- Loading, empty, and error states work correctly.
- Saved data remains available after a page refresh and can be retained across normal emulator restarts using import/export.

Use Vitest for both frontend and backend tests. Use Vue Test Utils for frontend component tests. Use Supertest for HTTP API tests. Cover core API behavior and validation with automated tests. Add focused frontend tests for important form behavior, local state updates, and pagination where practical. Use fictional test data and isolate test data from the local development collection or project.

Run relevant tests, type checks, and builds before considering the MVP complete.

## 9. Local Development and Documentation

- Provide root-level npm scripts for installing or managing dependencies and starting the frontend, backend, and Firestore Emulator with minimal manual steps.
- Use Vite for the frontend development server and production build.
- Document the required Node.js and Java versions, installation steps, startup commands, local URLs, frontend and backend test commands, type-checking commands, and build commands in README.md.
- Configure Firestore Emulator import/export so local data can survive normal shutdown and restart.
- Provide an optional, repeatable seed command with fictional patients covering all four statuses and including `createdAt` timestamps. Do not overwrite existing patient data unexpectedly.
- Include an `.env.example` if environment variables are needed, without real credentials.
- Explain key technical decisions, assumptions, trade-offs, and known limitations concisely in README.md, including the summary-only list, fresh detail requests, newest-first ordering, local state updates after confirmed saves (and their lack of cross-client synchronization), and the difficulty of distinguishing identical names without opening details.
- State that the MVP is not production-ready and must not be used with real patient information.

## 10. Out of Scope

Do not implement the following unless explicitly requested:

- Patient deletion (both hard deletion and soft deletion).
- Authentication, authorization, or multiple user roles.
- Provider accounts or multi-tenant data isolation.
- Search, filtering, user-controlled sorting, or server-side pagination. Fixed newest-first ordering and client-side pagination are required as part of FR-02.
- Dashboards, analytics, or status statistics.
- Appointments, medical records, billing, or insurance management.
- Audit history, notifications, or real-time synchronization.
- Cloud deployment, CI/CD infrastructure, or production compliance features.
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
