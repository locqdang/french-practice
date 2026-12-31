# Tasks: Drill Keyword Search

## Setup and foundation

- [x] T001 Confirm project layout, existing search/attempt boundaries, and ignore rules in `.gitignore`, `.dockerignore`, and `src/app.ts`.

## US1: Find a question and practise it

Independent test: find a known accented question, select it and return to the same results.

- [x] T002 [US1] Add failing search API coverage in `tests/integration.test.ts`.
- [x] T003 [US1] Add bounded matching and authenticated route in `src/search.ts`, `src/contracts.ts`, and `src/app.ts`.
- [x] T004 [US1] Add search and return to results in `web/App.vue` and `web/formats.css`.
- [x] T005 [US1] Verify desktop and touch search flow in `tests/practice.spec.ts`.

## Verification

- [x] T006 Run all gates in `specs/009-drill-keyword-search/quickstart.md` and record the results.

T002 precedes T003, T003 and T004 use the same contract, and T005 verifies both together. US1 is the MVP; no additional stories.
Verification: TypeScript/Vite build passed; 14 unit, 2 integration, and 10 desktop/touch Playwright tests passed. Changed TypeScript/Vue files pass ESLint and `git diff --check`. Repo-wide `npm run lint` still reports six existing `no-undef` violations for Node globals in the unchanged `scripts/daily-listening-db.mjs`. Production was not changed.
