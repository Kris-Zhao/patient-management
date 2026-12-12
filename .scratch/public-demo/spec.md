# Public Demo Deployment

Status: ready-for-agent

## Problem Statement

The project owner needs a portfolio link where interviewers and other visitors can try the Patient Management MVP in a browser without local setup or a sign-in.

## Solution

Deploy the existing Vue and Express application as one public HTTPS service on Google Cloud Run. Serve the Vue build and REST API from the same origin. Store shared fictional patient records in a dedicated Cloud Firestore database in a separate demo project.

## User Stories

1. As a visitor, I want to open the demo over HTTPS without signing in so I can try it immediately.
2. As a visitor, I want to create, browse, view, and edit patient records so I can experience the main workflow.
3. As a visitor, I want to see that records are shared and that I should enter only fictional information so I can use the demo appropriately.
4. As a developer, I want the existing local and test commands to keep using their own emulators so I can work independently of the demo.
5. As the project owner, I want a project-scoped budget and a way to pause public access so I can respond to unexpected usage.

## Implementation Decisions

- Express serves the built Vue files and the existing REST API. In the cloud, it listens on `0.0.0.0` and the platform-provided `PORT`. The existing Vite development proxy and local startup commands remain in use.
- Enable Cloud Firestore only with `FIRESTORE_MODE=cloud`, an explicitly configured demo cloud project ID, and no `FIRESTORE_EMULATOR_HOST`. Reject conflicting or incomplete configuration at startup. Development and tests default to their existing local emulator configurations and fail at startup when required emulator settings are invalid or missing.
- Use a dedicated Cloud Run service account with `roles/datastore.user` granted in the demo project. The Firebase Admin SDK uses Application Default Credentials. Firestore Security Rules deny direct client access. Keep patient payloads out of application logs.
- Use only fictional data, including any seed records. Show one notice on the public patient list explaining that anyone can view and edit the shared records and that visitors should enter only fictional information.
- Set the Cloud Run service minimum to zero instances and maximum to one. Configure a project-scoped monthly budget of CAD 5, with email alerts at 50% and 100%. Review Cloud Run and Firestore usage after an alert and manually pause public access if usage is abnormal. Budget alerts can arrive after costs accrue.

## Testing Decisions

- Run `npm test`, `npm run typecheck`, and `npm run build` before publishing the link. Reuse the existing frontend and Express integration suites. Confirm that development and tests continue to use separate emulators and that invalid cloud or emulator startup settings fail safely.
- Use the deployed HTTPS URL as the end-to-end test surface. In an incognito window, verify anonymous access, the shared-data notice, and same-origin API requests. Create a fictional patient record, view it, edit it, and refresh to verify the saved edit persists. Confirm the write landed in the dedicated demo database before adding the link to the portfolio.

## Out of Scope

- Visitor authentication, including IAP, OAuth, Basic Authentication, and Firebase Authentication.
- API rate limiting, a patient-record count cap, CI/CD, and production use with real patient information.

## Further Notes

This deployment extends the original local MVP. The patient workflows, REST API contracts, and existing acceptance criteria come from [AGENTS.md](../../AGENTS.md).
