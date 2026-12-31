# Quickstart validation

Use Node 24 and an isolated MongoDB test instance. From the project root run `npm ci`, `npm run lint`, `npm run build`, `npm test`, `npm run test:integration`, and `npx playwright install chromium` followed by `npm run test:e2e`. Set `TEST_MONGODB_URI` explicitly for integration and E2E, never to the learner's live database. Tests use unique test namespaces.

For controlled deployment, follow the root README. Smoke from the actual desktop and phone against the private HTTPS URL, sign in, select and fix a drill, and verify the result in Progress. Keep this gate open until deployment is separately approved.
