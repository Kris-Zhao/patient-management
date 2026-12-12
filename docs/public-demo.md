# Public demo on Cloud Run

Use a dedicated Google Cloud project linked to a CAD Cloud Billing account. Keep the project exclusive to this demo and enter only fictional information. Run the commands from the repository root with the Google Cloud CLI and the locked npm dependencies installed. The operator needs permissions to enable APIs, provision Firestore, manage project IAM and Cloud Run, and create budgets on the billing account.

## Verify and configure the project

```sh
npm test
npm run typecheck
npm run build

export DEMO_PROJECT_ID='<dedicated-google-cloud-project-id>'
export BILLING_ACCOUNT='<cad-billing-account-id>'
export REGION='northamerica-northeast1'
export SERVICE='patient-management-demo'
export RUNTIME_ACCOUNT="patient-demo-runtime@${DEMO_PROJECT_ID}.iam.gserviceaccount.com"

gcloud auth login
npx --no-install firebase login
gcloud billing projects describe "$DEMO_PROJECT_ID"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com firestore.googleapis.com firebaserules.googleapis.com \
  billingbudgets.googleapis.com \
  --project="$DEMO_PROJECT_ID"
```

Confirm the project is linked to the intended billing account. The example uses Montréal for both Cloud Run and Firestore. Select the location before creating the database. [Firestore locations](https://docs.cloud.google.com/firestore/native/docs/locations)

For a new demo project, create its default Firestore database. For an existing dedicated demo project, reuse the default database if it is already in Native mode and contains only fictional data. Deploy the rules before opening public access.

```sh
gcloud firestore databases create --database='(default)' --location="$REGION" \
  --type=firestore-native --project="$DEMO_PROJECT_ID"
npx --no-install firebase deploy --only firestore:rules --config firebase.demo.json \
  --project "$DEMO_PROJECT_ID"
```

The rules deny all direct client reads and writes. The Express API uses Firebase Admin with Application Default Credentials from the service's dedicated runtime account. The Firestore IAM grant applies within the demo project. [Firebase Security Rules](https://firebase.google.com/docs/firestore/security/get-started)

```sh
gcloud iam service-accounts create patient-demo-runtime --project="$DEMO_PROJECT_ID"
gcloud projects add-iam-policy-binding "$DEMO_PROJECT_ID" \
  --member="serviceAccount:$RUNTIME_ACCOUNT" --role=roles/datastore.user
```

For source deployments, grant `roles/run.builder` to the project's Cloud Build account if needed. The deployer also needs permission to act as the runtime account. [Cloud Run source deployment permissions](https://docs.cloud.google.com/run/docs/deploying-source-code)

## Configure monthly budget alerts

Create the budget once. Check the billing account's existing budgets before rerunning this command. Confirm the owner receives alert emails through the billing account's IAM recipients or add the owner's Cloud Monitoring email notification channel to the budget.

```sh
PROJECT_NUMBER="$(gcloud projects describe "$DEMO_PROJECT_ID" --format='value(projectNumber)')"
gcloud billing budgets create --project="$DEMO_PROJECT_ID" \
  --billing-account="$BILLING_ACCOUNT" --display-name='Patient Management demo' \
  --filter-projects="projects/$PROJECT_NUMBER" --calendar-period=month \
  --budget-amount=5CAD --threshold-rule=percent=0.50 --threshold-rule=percent=1.00
```

The budget emails at 50% and 100% of actual monthly spend. Costs can accrue before alerts arrive and continue after the budget is exceeded. After an alert, review Cloud Run requests and Firestore reads and writes, and pause public access if usage is abnormal. [Cloud Billing budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets)

## Deploy and publish

Deploy privately first. Cloud Build uses the repository's Dockerfile, which builds the public notice into the Vue bundle. Cloud Run provides `PORT`. Set `FIRESTORE_MODE=cloud` and `FIRESTORE_DEMO_PROJECT_ID` explicitly. Leave `FIRESTORE_EMULATOR_HOST` unset.

```sh
gcloud run deploy "$SERVICE" --source=. --project="$DEMO_PROJECT_ID" --region="$REGION" \
  --service-account="$RUNTIME_ACCOUNT" --ingress=all --min=0 --max=1 \
  --set-env-vars="FIRESTORE_MODE=cloud,FIRESTORE_DEMO_PROJECT_ID=$DEMO_PROJECT_ID" \
  --invoker-iam-check --no-allow-unauthenticated
```

After verifying the service identity, scaling, database rules, and budget, open access and read the HTTPS URL.

```sh
gcloud run services update "$SERVICE" --project="$DEMO_PROJECT_ID" --region="$REGION" \
  --no-invoker-iam-check
gcloud run services describe "$SERVICE" --project="$DEMO_PROJECT_ID" --region="$REGION" \
  --format='value(status.url)'
```

Open the URL in an incognito window. Confirm the page opens anonymously and shows the shared-data notice. In the browser's Network panel, confirm the page and `/api/patients` use the same HTTPS origin. Create a fictional patient, view its details, edit it, then reload and view it again to verify that the edit persisted. In the Google Cloud console for the demo project, confirm the edited document appears in the default database's `patients` collection before adding the URL to the portfolio.

## Pause public access

Re-enable the Cloud Run Invoker IAM check.

```sh
gcloud run services update "$SERVICE" --project="$DEMO_PROJECT_ID" --region="$REGION" \
  --invoker-iam-check
```

This setup grants public access through the Invoker IAM setting. Keep the service's IAM policy free of `allUsers` and `allAuthenticatedUsers` invoker grants. Verify that an anonymous request is denied after pausing. Use the publish command above to resume public access. [Cloud Run public access](https://docs.cloud.google.com/run/docs/authenticating/public)
