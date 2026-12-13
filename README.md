# Patient Management

Patient Management is a lightweight web app built for the Finni Health take-home assignment. It lets a care provider create, view, and edit patient records and browse a paginated list by name and status.

**Use fictional patient information only. This MVP is not production-ready.**

## Live Demo

Use **Add Patient** to create a fictional record, then use **View** to inspect it or **Edit** to change its information or status. Reload the page to see the saved record. [Open the live demo](https://patient-management-demo-xrumlxqxza-nn.a.run.app/)

The demo is publicly accessible without signing in. Visitors share the same records and can view and edit one another’s entries. Cloud Run serves the Vue app and REST API from the same HTTPS origin. The demo uses a dedicated Cloud Firestore project. [Cloud Run deployment runbook](docs/public-demo.md)

## Local Setup

Install Node.js 22 LTS (22.12 or newer) or Node.js 24 LTS, and JDK 21 or newer for the Firestore Emulator. From the repository root, install the locked dependencies.

```sh
npm ci
```

Run the commands below in separate terminals from the repository root, in the order listed. Wait for the Firestore Emulator to start before launching the backend.

| Command | Local address |
| --- | --- |
| `npm run dev:emulator` | Firestore Emulator at `127.0.0.1:8080` |
| `npm run dev:backend` | Express API at `http://127.0.0.1:3000/api/patients` |
| `npm run dev:frontend` | [Vue app](http://127.0.0.1:5173) |

Vite proxies `/api` requests to Express. The backend and seed command use the checked-in loopback emulator address and demo project ID. Local setup requires no environment edits, cloud account, or credentials. [Local environment configuration](backend/.env.development)

### Seed Fictional Records

With the development emulator running, run `npm run seed` from the repository root. Reload the app if it is already open. On a fresh emulator, the command creates one fictional patient for each status. Rerunning it fills in missing seed records and preserves existing edits and creation timestamps.

### Keep Records Between Sessions

The first run starts empty. To keep local records, press **Ctrl+C** once in the emulator terminal and wait for export and shutdown to finish. The next run imports the snapshot from the gitignored `.firebase-data/` directory. An abrupt stop can lose changes made since the last successful export.

## Tests and Build

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run test:frontend` | Run Vitest tests, including Vue Test Utils component tests with real PrimeVue components and a mocked patient API |
| `npm run test:backend` | Run Vitest and Supertest integration tests against the Firestore Emulator |
| `npm test` | Run both suites |
| `npm run typecheck` | Check TypeScript in both workspaces |
| `npm run build` | Build the Vue app and compile the Express backend |

The backend test command starts an empty emulator on port 8180 with project ID `demo-patient-management-test` and shuts it down when the suite finishes, including on failure. It can run alongside the development emulator and uses its own temporary data.

## Architecture

- `frontend/` uses Vue 3, Vite, and PrimeVue with the Aura theme. It calls the REST API through a dedicated module built on the Fetch API.
- `backend/` uses Express and the Firebase Admin SDK. The backend handles validation and is the only layer that accesses Firestore.
- `shared/` contains TypeScript patient types, validation, and calendar-date logic used by both workspaces.

## Design Decisions

- **Summary list and fresh details.** The list API returns only ID, full name, and status. Each **View** or **Edit** action fetches the complete record by ID. To distinguish patients with identical names, open their details and compare fields such as date of birth or address.
- **Client-side search, filtering, and pagination.** Use **Name Search** to find part of a full name as you type. It ignores capitalization and surrounding spaces, and you can enter adjacent name prefixes such as `lin ch` for `Lina Chen`. **Status Filter** defaults to **All statuses** and can narrow the list to **Inquiry**, **Onboarding**, **Active**, or **Churned**. The browser applies both criteria to the summaries from one list request. Changing either criterion returns to page one and keeps the other criterion selected.
- **Newest-first results.** Firestore orders records by creation time, newest first, with descending document ID as the tie-breaker. PrimeVue keeps that order in the filtered results and shows 10 per page, with page numbers and **First**, **Previous**, **Next**, and **Last** buttons.
- **Local updates after confirmed saves.** Both criteria stay selected. A confirmed create prepends the summary and opens page one if the record matches. Otherwise, the current results and page stay in place. A confirmed edit updates the summary in place and keeps the current page when available. If it disappears, the list moves to the last available page, or page one if there are no matches. Both updates use the save response. Refresh the page to see changes made in another tab or browser.
- **Safe retries for unconfirmed creates.** A create uses a UUID as its idempotency key and Firestore document ID. If the save cannot be confirmed, **Retry** sends the original payload with the same UUID, so a replay returns the existing record if the first write succeeded. **Cancel** closes the form and refreshes the list once, since the record may already have been saved. [Creation UUID ADR](docs/adr/0001-use-creation-uuid-as-patient-document-id.md)
- **Calendar dates.** The API and Firestore store date of birth as a `YYYY-MM-DD` string, which preserves the same birthday across time zones. [Date of birth ADR](docs/adr/0002-store-date-of-birth-as-a-calendar-date.md)

## Assumptions and Limitations

- The intended local user is a trusted care provider. The app has no authentication or authorization.
- Middle name is optional and is saved as an empty string when omitted or blank. First name, last name, date of birth, status, and address are required. Address is a single free-text field.
- Dates of birth must be valid calendar dates and cannot be in the future. The browser and server each use their local calendar to determine today. Server validation is authoritative.
- Churned records are available for viewing and editing under **All statuses** or **Churned** when they match the name search. Patient deletion is outside the MVP scope.
- If edits overlap, the last successful write determines all editable fields. The MVP does not synchronize open tabs or detect concurrent edits.

See the [full MVP specification](AGENTS.md) for the REST API contract and acceptance criteria.
