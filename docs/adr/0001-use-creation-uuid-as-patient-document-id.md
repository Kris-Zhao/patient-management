# Use the creation UUID as the patient document ID

If a create response is lost, the patient record may already exist. Use the creation operation's UUID as the Firestore document ID so `create()` can reject a second write to the same document, keeping the operation and record identity together without coordinating a separate lookup. This makes the UUID part of the public patient ID contract while leaving records from distinct operations independent.

See the [request idempotency contract](../../AGENTS.md#create-patient-request-idempotency) for validation and replay behavior.
