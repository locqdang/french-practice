# Data model

- `drills`, `_id` authored stable slug: current `revision`, validated content (skill slug, optional context, prompt, unique error span, accepted replacements, spacing behavior, hints, explanation, minimal source reference), `hidden`, creation/update time. Changed content advances the revision; an identical import is a no-op. Hiding survives import.
- `attempts`, `_id` UUID: `drillId`, revision, immutable content snapshot, skill, created time, state/stage (`spot`, `fix`, `done`), version, submissions with UUID, input, outcome, timestamp and assistance; completed time and stable per-request response for idempotency. Open attempts do not count in progress. No attempts during import.
- `sessions`, `_id` token hash, `expiresAt` (TTL index). Single provisioned account in server configuration.
- Skills use stable slugs and display labels. Progress is derived from attempts, shows separate stage outcomes and recent corrections; no evidence is inferred from authoring metadata. Due date uses latest completed attempt per skill. Use a database name starting with `french_practice`, including test namespaces.
