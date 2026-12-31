# Implementation Plan

Use existing Vue/TypeScript transport, state machine, MongoDB and test harness. Add two typed pack formats. Legacy spot records still lack a type; normalize missing type at runtime. New prompts contain one `___`; conjugation adds public infinitive and tense. Reuse phase `fix` for typed answers and distinguish format in the attempt snapshot and API. Record spotting statistics only where the phase applies; keep scheduling across one skill and prefer eligible drills within a requested format.

Use a multi-stage Node 24 image, locked npm dependencies, non-root runtime, private config mounted read-only and parsed by Node. Docker DNS does not promise mDNS; Use a database hostname resolvable inside Docker, or a deployment-local host mapping. Internal app bind is container-wide; host bind remains loopback. Add health based on live Mongo ping. Compose definitions and Dockerfile exclude secrets and local drill batches from the build context. Deployment is still separate.

Verification: unit tests for pack schema, new grading and summary math; real Mongo tests for imports, routes, and account continuity; desktop/touch Playwright; Compose runtime smoke with the test Mongo override and no real config files. Old tests remain in the gate.
