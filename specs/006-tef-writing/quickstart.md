# TEF writing quickstart

## Local verification
Run `npm test`, then `npm run build`, and pass a disposable loopback MongoDB URI as `TEST_MONGODB_URI` to `npm run test:integration` and `npm run test:e2e`. Browser feedback uses a deterministic test grader, not a live account. Run `npx eslint src/app.ts src/server.ts src/writing.ts src/writing-worker.ts web/App.vue web/Writing.vue tests/writing.test.ts tests/practice.spec.ts` for the changed files. Existing repository-wide lint debt in `scripts/daily-listening-db.mjs` is unrelated.

## Subscription sign-in and rollout (after approval)

Start from `the project root`. Keep the daily listening mount and any local Compose overrides used by the deployment. First validate merged config. Then start only the worker initially:

```sh
dc() { docker compose -f compose.yaml -f specs/005-daily-listening/compose.daily.candidate.yaml -f compose.writing.yaml "$@"; }
dc config --quiet
dc up -d --build --no-deps writing-grader
dc exec writing-grader codex -c 'forced_login_method="chatgpt"' login --device-auth
dc exec writing-grader codex login status
```

If Codex reports a transport error at `/api/accounts/deviceauth/usercode`, check DNS and the system CA bundle inside the grader. A Node fetch can succeed with bundled roots even when the native CLI has no system trust store. `Dockerfile.writing` installs `ca-certificates`; verify TLS against the system bundle using an unauthenticated HEAD to the exact endpoint (HTTP 405 is expected), then retry the private login. Do not bypass TLS verification.

The learner must follow the CLI's sign-in instructions privately. If device login is disabled, enable device code authorization in ChatGPT security settings or ask the workspace admin. Do not post the device code, use an API key, or mount Hermes credentials. The `writing-codex-home` volume is dedicated to the worker. Before live app rollout, use a synthetic Section A answer with the worker socket to verify one structured real grade. Do not use a real learner draft for the initial smoke test.

```sh
dc exec -T writing-grader node --input-type=module -e 'import {connectWriting} from "./src/writing.ts"; const grader=connectWriting("/run/writing/grader.sock"); const r=await grader({topicId:"section-a-chien",draft:"Le chauffeur a arrêté son autobus. Une passagère a reconnu le chien : il appartenait à son voisin. Elle a appelé le propriétaire, qui est venu le chercher quelques minutes plus tard."}); console.log({hasTaskFeedback:!!r.task,corrections:r.corrections.length});'
```

Only after successful sign-in, live synthetic smoke and approval to recreate the app:

```sh
dc up -d --build --wait app writing-grader
```

Check the live app health, writing navigation and a synthetic submission. Check that listening still works. Roll back by recreating `app` with the original three files and stopping only `writing-grader`; keep its volume unless explicitly removing the login. Credentials are never shared with the app. No draft or result is stored in MongoDB. OpenAI account and retention policies still apply.
