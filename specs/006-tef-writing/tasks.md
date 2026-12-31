# Tasks: TEF Writing Practice

## Setup
- [x] T001 Record writing contract in specs/006-tef-writing/contracts/http.md.

## US1 and US2: Private writing feedback
- [x] T002 [US1] Add browser coverage in tests/practice.spec.ts and validation coverage in tests/writing.test.ts.
- [x] T003 [US1] Add prompt and feedback contracts in src/writing.ts and editor/results in web/Writing.vue.
- [x] T004 [US2] Wire existing guards and implement private sidecar in src/app.ts, src/server.ts, src/writing-worker.ts, Dockerfile.writing and compose.writing.yaml.
- [x] T005 [US2] Verify candidate and record sign-in/run instructions in specs/006-tef-writing/quickstart.md (10 unit, 2 integration, 6 browser tests; changed-file lint, two images and unsigned-in worker smoke passed).
- [x] T006 [US2] Confirm private ChatGPT authentication and verify a genuine Codex grade for a synthetic Section A answer through the grader socket. Confirmed the agreement correction « Les passagers était » → « Les passagers étaient » and short-answer feedback.
- [x] T007 [US2] Activate the live app and verify writing and listening using specs/006-tef-writing/quickstart.md. Live authenticated correction HTTP 200, daily listening range HTTP 206, unauthenticated requests rejected, and diagnostic session removed. Grader was not restarted.
