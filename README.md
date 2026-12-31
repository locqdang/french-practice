# Atelier de français

A single-account LAN app for French error spotting and correction. Vue 3 + TypeScript, a same-origin Express API, and a dedicated database on an existing MongoDB server. The app does not send learner data to an AI service.

## Verify locally

Use Node.js 24 and a **disposable** MongoDB isolated from your real data. Set `TEST_MONGODB_URI` to that disposable server. The suites create and drop their own uniquely named test databases. Do not point this variable at your real instance.

```sh
npm ci
npm run lint
npm run build
npm test
npm run test:integration
npx playwright install chromium
npm run test:e2e
```

## Start with Docker Compose

Uses the existing `~/.config/french-practice/runtime.env`. Keep it outside the repository and restrict it to its owner. No MongoDB service runs on the production stack; the container connects to the URI you already configured. Use a database hostname resolvable inside Docker or its LAN IP. If the config is elsewhere, set `FRENCH_PRACTICE_CONFIG` to its absolute path. For a non-default config owner, set `FRENCH_PRACTICE_UID` and `FRENCH_PRACTICE_GID` to the owner's non-root IDs.

Stop any host-run copy using port 4181 first. Preserve both the daily listening mount and the authenticated Codex grader when rebuilding the live stack. For the initial private Codex sign-in and a synthetic correction check, see [TEF writing quickstart](specs/006-tef-writing/quickstart.md).

```sh
docker compose -f compose.yaml \
  -f specs/005-daily-listening/compose.daily.candidate.yaml \
  -f compose.writing.yaml up -d --build --wait app writing-grader
```

Startup reads existing drills from MongoDB. It does not load or import JSON packs. Use the separate authoring/import command only when adding drills or provisioning a new, empty database.

Open <http://127.0.0.1:4181> on the host by default. To opt into unencrypted HTTP on a specific LAN address, set `FRENCH_PRACTICE_LAN_IP` and explicitly add `-f compose.lan.example.yaml` after `-f compose.yaml` in the command above. Do not expose it outside the LAN or forward port 4181. The app account (username and password hash) is in the mounted configuration, not MongoDB. MongoDB retains sessions, drills and completed or incomplete attempts across restarts. To stop the app, run `docker compose stop`. To monitor startup, use `docker compose ps` and `docker compose logs --tail 30 app`. Changing the published host port also requires changing the loopback `APP_ORIGIN` in your config. To use HTTPS instead, run with the base file only (`docker compose -f compose.yaml up -d`) and configure a private proxy as described below.

To verify Compose without touching your own database, run `npm ci`, `npm run build`, `npx playwright install chromium`, then `bash tests/check-compose.sh`. It uses a unique Compose project, generated test-only configuration and a disposable database.

## Configure for a private LAN

1. Create a MongoDB user with read/write access only to a dedicated `french_practice` database (or a named `french_practice_<suffix>` database). Do not use an administrator account. Keep MongoDB itself private and use encrypted MongoDB transport where appropriate.
2. Set `MONGODB_URI`, optionally `MONGODB_DB`, and `APP_USERNAME` in a private service environment. Set `APP_PASSWORD_HASH` to the generated hash below. Never commit any of these values. Use an interactive local shell; do not paste a credential into chat or a command-line flag. The hash includes literal dollar signs, so preserve it as a literal value in your service configuration.

   ```bash
   read -r -s -p 'New app password (at least 12 characters): ' private_pass
   printf '\n'
   printf '%s\n' "$private_pass" | npm run --silent password:hash
   unset private_pass
   ```

3. Build with `npm ci && npm run build`. With the private environment loaded, `npm run import -- content/starter-drills.fr.json` loads the seed drills. Repeating the same import does not duplicate them or create history.
4. Start with `npm start`. It binds **only** `127.0.0.1` on `PORT` (default `4181`). A loopback-only test can use `http://127.0.0.1:4181`. For phone access, set `APP_ORIGIN` to the exact private HTTPS origin, and configure a TLS reverse proxy on the **same host** to forward to `127.0.0.1:4181`. Trust the LAN CA on the phone. Bind the proxy to the private LAN interface and restrict the listener to the intended LAN subnet. Do not port-forward it or publish it through a tunnel. Keep the proxy and MongoDB configs outside the repo.
5. From a real phone and desktop on the LAN, sign in, complete a drill, reload, confirm the history is still present, sign out, and confirm the protected views are inaccessible.

If changing the username or password, stop the service and revoke existing app sessions (the dedicated DB's `sessions` collection) as part of rotation. For rollback, stop or revert only the app service and its proxy route; retain the dedicated database. Back up the database before an intentional destructive operation.

## Add or revise drills

The assistant can prepare an input file in `local-content/` using the shape of `content/starter-drills.fr.json`, then use `npm run import -- local-content/<batch>.json` with the authorized private environment. There is no public ingestion API. Use a new stable ID per new sentence; reuse an ID intentionally for an edit. A pack contains only one drill format. For typed formats, use the shape of `content/starter-blank.fr.json` or `content/starter-conjugation.fr.json`, one `___`, and one or more accepted replacements. Conjugation also needs the infinitive and the tense. An older attempt retains its original prompt and grading. Imports validate the whole batch first, then upsert each independently. Retry the same file if a database failure interrupts a batch. Check the import result, then look up the drill under its topic in the app.

For spotting drills, write one natural French sentence with one intended error. Pick a unique word or contiguous word span that the learner can select, and provide fixes and separate hints. For all formats, store only the source detail needed to explain the drill. Do not use a correct variant as the error. The basis `question` or `lesson-variation` is not evidence of a learner mistake. Use an empty accepted replacement for deletion and `joinNext: true` for a replacement that elides the space before a following word.

## Listening practice

`content/starter-listening.fr.json` adds eight TEF Canada-style listening excerpts (12 questions), covering all eight document families. Only the original starter audio and illustrations are tracked in `listening-media/`. They are protected by the same session as exercises. The importer validates that referenced assets are present. Install the updated app before importing the pack with `npm run import -- content/starter-listening.fr.json`; it is not auto-imported at startup.

Choose **Compréhension orale** in the format menu. Listen as often as needed, then submit every answer for the clip together. The correction and transcript are available afterward. Progress counts a clip as correct on the first attempt only when every answer is correct. These practice results are not a TEF or CEFR score.

## Review behavior

Mixed practice serves up to six drills, with due items prioritized and room for new drills. A correct answer without either hint schedules the skill in three days. Misses or assisted results schedule it in one day. If possible, the queue uses a different sentence when a skill comes due. Topic practice can include not-yet-due items. Skips and incomplete sessions do not count as scores. The first-try correction count measures only the correction stage; only the fully independent count requires success on both first tries.
