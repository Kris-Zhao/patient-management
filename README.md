# Patient Management

A take-home MVP for creating, viewing, and editing fictional patient records. The application is not production-ready. Use fictional patient information only.

See [AGENTS.md](AGENTS.md) for the MVP specification and the [REST API contract](AGENTS.md#5-rest-api).

## Known Limitations

Request idempotency prevents a retry of one Create Patient operation from creating another record. Closing the dialog or reloading the page clears the retry data, so submitting again starts a new operation. Separate operations can create records for the same patient.

If two tabs edit the same patient, the last successful save determines all editable fields. A form opened before an earlier save can overwrite those changes, even when the two tabs edited different fields.

## Future Improvements

- Patient duplicate detection. Explore how to flag potential matches across separate creation operations for a care provider to review.
