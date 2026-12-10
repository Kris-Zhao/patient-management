# 05: Seed and Retain Local Patient Records

**What to build:** A care provider can populate the local app with fictional examples and resume with the same records after a normal emulator restart.

**Blocked by:** [01: Create and View a Patient Record](01-create-and-view-a-patient-record.md).

**Status:** ready-for-agent

## Acceptance criteria

- [ ] Provide an optional root seed command covering Inquiry, Onboarding, Active, and Churned. Use fixed `seed-` IDs, generate `createdAt` for new records, and only fill missing seed records. Preserve existing records and their timestamps.
- [ ] Configure import and export for the development Firestore Emulator. A normal shutdown and restart retains created and seeded records. The temporary test emulator starts with empty data and stays separate from development imports and exports.
- [ ] Complete README instructions for Node.js and Java versions, installation, startup, local URLs, seeding, frontend and backend tests, type checks, and builds. Include `.env.example` if configuration variables are required. Document the agreed local workflow, trade-offs, and known limitations, including how to distinguish same-name patients by opening their details. Use fictional data only.

## Testing requirements

- [ ] Run the seed command repeatedly against isolated data. Verify that missing seed records are filled in and that previously changed fields and `createdAt` values are preserved. Verify a seeded record can be opened in the app by ID.
- [ ] Create a fictional record through the UI, stop the development emulator normally, restart it with the configured import, and verify that both the created record and seeded records remain viewable.
- [ ] Verify the documented commands from a clean local setup and run the relevant tests, type checks, and builds.

References: [MVP specification](../../../AGENTS.md), [local development and documentation](../../../AGENTS.md#9-local-development-and-documentation).
