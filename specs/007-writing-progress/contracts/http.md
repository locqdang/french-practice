# Private writing endpoints

- GET `/api/writing`: topic bank and grading availability.
- POST `/api/writing/correct`: `{topicId,draft,requestId,threadId?,baseVersion?}`. New request with no thread creates V1. For a revision, thread and base version must match its current head. Same request ID and input replays its saved result. A stale or conflicting request returns 409. Responses show marking, CEFR band and version, not a single-draft numeric score.
- GET `/api/writing/history`: paginated metadata, totals and practice progress.
- GET `/api/writing/threads/:id`: original topic and all visible full versions, marking and levels.
- POST `/api/writing/mocks`: `{a,b}` scored version IDs, opposite sections only. Returns a saved estimate and its rubric identifier. Same pair replays.
