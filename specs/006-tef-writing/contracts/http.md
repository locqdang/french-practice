# Writing HTTP contract

`GET /api/writing` requires a learner session and returns `{ available, topics }`.

`POST /api/writing/correct` additionally requires the existing exact origin and JSON checks. Request `{ topicId, draft }`; response `{ feedback }` with `task`, `strength`, `corrections[{quote,replacement,reason}]`, `style[]`, and `priorities[]`. Invalid request: 400. Busy: 429. Unconfigured or signed out of the worker: 503. Invalid/upstream error: 502. Timeout: 504. No persistence. Worker accepts only a local Unix socket connection and repeats payload validation.
