# Implementation Plan: TEF Writing Practice

## Technical Context
Keep Vue, Express, Zod and Node 24. Add a protected same-origin API and a private, non-root Codex sidecar reached over a shared Unix socket. No new database entity. Existing project's constitution is an untouched scaffold.

## Research and Design
OpenAI documents `codex exec`, device sign-in, structured results, and ephemeral runs. Programmatic key auth is the vendor default, but the learner explicitly chose ChatGPT sign-in. Pin the CLI, disable tools/web search and keep read-only sandbox policy, an empty grading working directory, dedicated credential volume, and no app config/DB credentials in the sidecar. The worker has no TCP listener. Drafts and command output never go to app/worker logs. Emit only a coarse failure category. Apply a hard timeout, response size limit and one in-flight request. Account sign-in and real provider smoke are separate from deterministic tests.

## Verification
- Unit: stimulus selection, input bounds, quote grounding, validation and private worker client.
- Integration: existing session and same-origin gates, timeout/failure, concurrent refusal, no attempts persisted.
- Desktop and touch: switch task, enter draft, submit, preserve draft on failure and show labeled feedback on retry.
- Run lint, build and full suites on disposable MongoDB. Validate merged Compose, build sidecar, exercise the unsigned-in worker and verify CLI settings. Pause before live deployment. A real grade requires learner sign-in.
