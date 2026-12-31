# Writing history and TEF-style reporting

## US1: Record writing and rewrites
The signed-in learner submits a first draft and sees its feedback and estimated writing level. They can open a previous draft and explicitly start a revision, or start a new attempt on the same topic. Every successfully graded submission preserves its full original text, prompt, date, complete marking and internal practice mark. Earlier versions are never overwritten. Failed grading keeps the editor text and creates no scored version. Existing unsaved writing cannot be backfilled.

## US2: Track progress and a paired mock
Show recent initial attempts separately from revisions, recurring corrections by category, and saved exact-version A+B pairs. An individual draft shows its estimated CEFR writing level but no numeric mark. Selecting two graded versions from opposite sections produces a saved paired practice score on the 0–699 scale and an estimated writing level. Retrying the same submission or pair must not duplicate it.

## US3: More practice material
Ship six original topics per section in addition to the two existing topics. Mark a topic attempted only after one saved version. Distinguish news continuations from argument letters.

## Requirements and verification
- All history is session-protected, no-store, scoped to the existing private learner database and excluded from drill statistics and request logs. Submission copy names OpenAI and persistent local storage before submission.
- Use published TEF criteria and CEFR descriptors. Combined score is a transparent app estimate, not official calibration or NCLC. Preserve the rubric version for every grade and pair.
- Unit: catalogue, level boundaries, feedback grounding. Integration/browser: failed/successful grading, write/reload/revise/version integrity, cross-origin and signed-out rejection, separate initial/revision stats, opposite-section pairs and duplicate rejection/replay. Verify build, changed-file lint, isolated Mongo and desktop/touch before requesting rollout.
