# Tasks: French Practice V1

## Phase 1: Setup
- [x] T001 Configure and install the Vue/TypeScript, server and verification toolchain in `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `.gitignore`.

## Phase 2: Foundation
- [x] T002 Write red domain tests in `tests/domain.test.ts`; implement typed contracts and seed schema, transitions, and grading in `src/contracts.ts` and `src/domain.ts` (FR-004–008, SC-002, SC-005).
- [x] T003 Implement versioned atomic attempts, revision snapshots and isolated MongoDB in `src/store.ts` (FR-006, FR-010, FR-011, SC-003, SC-005).

## Phase 3: Private access and start practice (US1)
- [x] T004 [US1] Define auth and endpoint integration checks in `tests/integration.test.ts`; implement account auth, protected HTML data API and start practice in `src/app.ts`, `src/server.ts`, `web/App.vue` (FR-001–003, FR-011, SC-001, SC-003).

## Phase 4: Spot and fix (US2)
- [x] T005 [US2] Implement browser stage flow, keyboard/touch selection, hints, retries, explicit deletion, duplicate-safe retries and feedback in `src/app.ts`, `web/App.vue`, `web/style.css`; extend `tests/integration.test.ts` and write `tests/practice.spec.ts` (FR-004–007, SC-002, SC-005).

## Phase 5: Topic and progress (US3)
- [x] T006 [US3] Implement topic filtering, schedule, recent errors and separate progress counts across `src/domain.ts`, `src/store.ts`, `src/app.ts`, `web/App.vue`; verify mixed queue and restart in `tests/integration.test.ts` (FR-003, FR-007–008, SC-003).

## Phase 6: Authorized authoring and seed (US4)
- [x] T007 [US4] Implement import, repeatability, hide and skip in `src/manage.ts`, `src/store.ts`, `src/app.ts`, `web/App.vue`; verify invalid and authorized additions in `tests/integration.test.ts` (FR-009–011, SC-004).

## Phase 7: Verification and handoff
- [x] T008 Document safe deployment and authoring in `README.md`; run type checking, lint, build, unit, real MongoDB integration, desktop/touch E2E in `tests/` and `playwright.config.ts`. Leave physical deployment smoke for approval (SC-001–005).

Dependencies: T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008. Tests for contracts precede the related runtime code; browser assertions and UI styling can be prepared in parallel after the interface stabilizes. MVP checkpoint: sign in and complete both stages; V1 adds topic selection, reviews and authoring before handoff.

## Phase 8: Convergence

- [ ] T009 After deployment approval, configure the dedicated app account/database and private HTTPS route per `README.md`, then verify real desktop and physical phone login, drill, persistence, and sign-out before declaring SC-001 fully verified (partial: desktop/touch emulation passed, physical LAN untouched).
