# Feature Specification: TEF Writing Practice

## User Scenarios & Testing
### US1 (P1): Request a correction
An authenticated learner picks an original TEF-style Section A or B topic, writes a draft, and explicitly submits it. The learner sees feedback on the task, corrections grounded in the draft, optional style and up to three priorities.

**Acceptance:** Editing does not submit. Before sending, the page names OpenAI and warns against sending sensitive details. Feedback is visibly unofficial. The draft stays in the editor on success, timeout and failure. The learner can revise and resubmit.

### US2 (P1): Keep correction private and bounded
Signed-out and cross-origin requests cannot start a correction. Empty, oversized and unknown-topic submissions are rejected. A concurrent request cannot start another grading operation. If the provider is unavailable, the app reports it without inventing feedback.

## Requirements
- FR-001: Offer original Section A and B prompts and one explicit “Faire corriger” action.
- FR-002: Use the learner's ChatGPT subscription via a dedicated Codex login, not API-key billing or Hermes credentials.
- FR-003: Do not persist draft or feedback in the app, and do not log them. Do not count writing as drill progress.
- FR-004: Preserve existing login/origin protections and validate feedback before display. Quotes must occur in the submitted draft.
- FR-005: Separate genuine errors from optional improvements and label feedback as training only.

## Success Criteria
- SC-001: Both topics are selectable and can be submitted on desktop and touch layouts.
- SC-002: One deliberate click produces one request, with no parallel grading or automatic retry.
- SC-003: A failed attempt leaves all text available to revise or retry.

## Assumptions and Scope
One starter topic per section, visible word count, no timers, official scores, reading, or saved history. OpenAI-side handling follows the learner's account settings. Live activation requires a separate rollout decision.
