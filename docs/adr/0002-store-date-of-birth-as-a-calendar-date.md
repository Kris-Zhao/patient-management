# Store date of birth as a calendar date

A patient's birthday should stay the same when viewed in a different timezone. Use a `YYYY-MM-DD` string as the API and storage representation so the record carries a calendar date independent of an instant. Use each runtime's local calendar to check whether the date is in the future, with the server authoritative when the two calendars disagree.

See the [MVP assumptions](../../AGENTS.md#assumptions) for the local date rules.
