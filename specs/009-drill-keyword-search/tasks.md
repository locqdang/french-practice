# Tasks: Drill Keyword Search

## Setup and foundation

- [x] T001 Confirm project layout, existing search/attempt boundaries, and ignore rules in `.gitignore`, `.dockerignore`, and `src/app.ts`.

## US1: Find a question and practise it

Independent test: find a known accented question, select it and return to the same results.

- [x] T002 [US1] Add failing search API coverage in `tests/integration.test.ts`.
- [x] T003 [US1] Add bounded matching and authenticated route in `src/search.ts`, `src/contracts.ts`, and `src/app.ts`.
- [x] T004 [US1] Add search and return to results in `web/App.vue` and `web/formats.css`.
- [x] T005 [US1] Verify desktop and touch search flow in `tests/practice.spec.ts`.

## Full-question follow-up (US1)

- [x] T007 [US1] Add failing passage-only and choice-only matching tests in `tests/domain.test.ts` and extend the real search flow in `tests/practice.spec.ts`.
- [x] T008 [US1] Extend the allowlist in `src/search.ts` without including protected feedback or expanding the response payload.
- [x] T009 Re-run the gates in `specs/009-drill-keyword-search/quickstart.md`.

## Verification

- [x] T006 Run all gates in `specs/009-drill-keyword-search/quickstart.md` and record the results.

T002 precedes T003, T003 and T004 use the same contract, and T005 verifies both together. US1 is the MVP; no additional stories.
Verification: TypeScript/Vite build passed; 14 unit, 2 integration, and 10 desktop/touch Playwright tests passed. Changed TypeScript/Vue files pass ESLint and `git diff --check`. Repo-wide `npm run lint` still reports six existing `no-undef` violations for Node globals in the unchanged `scripts/daily-listening-db.mjs`. Production was not changed.
Full-question follow-up: changed-file ESLint and build passed, along with 15 unit, 2 integration, and 10 browser tests. After deployment, the running container passed passage, choice, and hidden-transcript matching checks against bundled fixtures.
