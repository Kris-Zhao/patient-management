# Patient Management

This context covers the patient information a care provider creates, views, and edits. See [AGENTS.md](AGENTS.md) for the MVP requirements.

## Language

### Care Provider

The person who maintains **Patient Records** in the application.

### Patient Record

One entry containing a patient's information. Separate records can refer to the same person.

### Churned

A patient status indicating that the patient no longer receives services. The **Patient Record** remains available to the **Care Provider**.

### Date of Birth

The calendar date on which the patient was born.

### Create Patient Operation

One attempt by a **Care Provider** to add a **Patient Record**. Retrying an attempt with an unconfirmed outcome continues the same operation.

### Patient Duplicate Detection

Identifying **Patient Records** from separate **Create Patient Operations** that may refer to the same person.
