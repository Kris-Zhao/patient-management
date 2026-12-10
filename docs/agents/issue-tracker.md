# Local Markdown Issue Tracker

- Read or update an existing issue at its referenced file path. To publish a new issue, create `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, with one file per issue and numbering starting at `01` within each feature.
- Record the triage label on a `Status:` line near the top of the issue. Use the values in [Triage Labels](triage-labels.md). Append comments under `## Comments`.
- Use [AGENTS.md](../../AGENTS.md) as the authoritative Patient Management MVP specification. When a skill needs a separate feature brief, store it at `.scratch/<feature-slug>/spec.md` and refer to the relevant MVP requirements in `AGENTS.md`.

## Wayfinding operations

- Keep the map at `.scratch/<effort>/map.md` and decision tickets in that effort's `issues/` directory, using the issue naming convention above.
- Record the question in the ticket body and the ticket type on a `Type:` line (`research`, `prototype`, `grilling`, or `task`). List prerequisites on a `Blocked by: NN, NN` line. A ticket is unblocked when every listed prerequisite is resolved.
- Pick the lowest-numbered open, unblocked, unclaimed ticket. Save `Status: claimed` before starting. To resolve it, append `## Answer`, set `Status: resolved`, and add a short summary and link to the map's Decisions-so-far section.
