# Patient Management

This take-home MVP supports creating, browsing, viewing, and editing fictional patient records. It is not production-ready. Use fictional patient information only.

## Local setup

Use Node.js 22.12+ on the Node.js 22 LTS line or Node.js 24 LTS. The bundled Firebase CLI requires JDK 21 or newer.

Install the locked dependencies from the repository root.

```sh
npm ci
```

Start each process in a separate terminal from the repository root.

| Command | Local address |
| --- | --- |
| `npm run dev:emulator` | Firestore Emulator at `127.0.0.1:8080` |
| `npm run dev:backend` | Express API at `http://127.0.0.1:3000/api/patients` |
| `npm run dev:frontend` | Vue app at `http://127.0.0.1:5173` |

Open the Vue app and choose **Add Patient**. Enter fictional information and save. Use **View** to inspect the record or **Edit** to update it.

Vite proxies `/api` requests to Express. The backend scripts load the loopback emulator address and demo project ID from [backend/.env.development](backend/.env.development). No Firebase account or credentials are required. Records survive browser reloads while the development emulator is running. The development emulator starts empty on restart.

## Verification

| Command | Purpose |
| --- | --- |
| `npm run test:frontend` | Vitest component tests with Vue Test Utils and real PrimeVue components |
| `npm run test:backend` | Vitest and Supertest integration tests with Firestore |
| `npm test` | Run both suites |
| `npm run typecheck` | Check TypeScript in both workspaces |
| `npm run build` | Build the Vue app and compile the Express backend |

The backend test command starts an empty emulator for `demo-patient-management-test` on port 8180 and shuts it down when the suite finishes, including on failure. It can run alongside the development emulator.

## How records are displayed

The list API returns a summary with an ID, full name, and status for each record. Firestore orders records by creation time, newest first, and breaks ties by descending document ID. PrimeVue displays ten records per page.

Each **View** or **Edit** action fetches the full record by ID. If patients share a name, open their details to distinguish them by fields such as date of birth and address. Date of birth stays a calendar string in the UI, API, and database. Records marked **Churned** remain visible and editable.

After a confirmed create, the app prepends the returned summary and opens page one. After a confirmed edit, it replaces the matching summary on the current page. Reload the page to see changes made in another browser tab.

See [AGENTS.md](AGENTS.md) for the full MVP specification and [the creation ID ADR](docs/adr/0001-use-creation-uuid-as-patient-document-id.md) for the choice of document ID.
