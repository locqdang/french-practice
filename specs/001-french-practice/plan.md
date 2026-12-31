# Implementation Plan: French Practice V1

Active feature: `001-french-practice` (Spec Kit feature directory, not a Git branch).

## Technical context and gates

Vue 3 with TypeScript single-file components and Vite production assets; Node 24 with TypeScript type stripping, Express 5, official MongoDB Node driver, Zod, Node test runner and Playwright. Run `vue-tsc` and ESLint separately from the Vite build. Single service, same-origin requests, one learner. Dedicated app database on the configured MongoDB. Default bind to localhost; LAN deployment uses an explicitly configured HTTPS origin and a trusted local reverse proxy or direct TLS. No exposure or actual database configuration in this build pass. No project constitution rules yet (template only).

## Decisions

- `src/domain.ts`: drill validation, replacement, transition logic, scheduling, progress. `src/store.ts`: Mongo access and atomic attempt updates. `src/app.ts`: auth and API. `src/server.ts`: startup. `src/manage.ts`: local authorized file import and password-hash generation. `web/`: Vue learner UI. `dist/`: built public assets only. Shared TypeScript transport types live in `src/contracts.ts`.
- A session offers up to six exercises. Reserve up to two slots for new exercises if available; use the remaining slots for due reviews. If only one category is available, use it alone. Future reviews do not appear in mixed practice, but are eligible in topic practice. A mixed session with both classes always includes both. Prefer an unseen variant of a due skill over the last sentence. Reviews: assisted or missed results come due in one day, independent successes in three days. Estimate independent success from first tries on both stages. Show zero scores as no evidence until attempted. Skips create no grades.
- Keep one attempt per drill run with an immutable revision snapshot and append submissions in a single-document versioned update. Deduplicate submission UUIDs within that document. Compute progress from completed attempts; keep incomplete attempts, but exclude them from progress. A displayed hint counts as assistance before the next submission. An exposed spot location is recorded separately.
- The assistant imports from a local structured file through an operator-authorized CLI, using the user's preconfigured app-only database connection. No browser ingestion, unauthenticated port, automated chat harvesting, or direct notebook sync.
- Password verification uses scrypt. Database sessions use hashed random tokens, HttpOnly SameSite=Strict cookies (Secure for HTTPS), expiry, and revocation. Use a configured exact origin guard for mutations and bounded login rate limiting. Fail closed without explicit runtime credentials. Log only generic operational errors, never learner text, passwords, or URIs.

## Verification plan

1. Node unit tests for deterministic validation, French normalization, replacement, independent vs hinted state, retry boundaries, and the queue.
2. Integration tests with a disposable real MongoDB for auth/projection, duplicate submission and retry bounds, revision isolation, queue mixing/filtering and progress after restart, repeatable seed and validation of intake.
3. Browser test on desktop Chromium and mobile-touch Chromium for actual sign-in and two-stage exercise; assert no page errors. Check responsive UI, keyboard operation, and accessible feedback.
4. Run lint/syntax checks and production asset check before browser E2E. Run convergence against FR-001–011 and SC-001–005. Physical phone, private DNS/TLS and the user's MongoDB are deploy smoke checks only; never claim those based on emulation.
