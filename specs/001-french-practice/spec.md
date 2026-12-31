# Feature Specification: French Practice V1

**Feature directory**: `specs/001-french-practice`
**Created**: 2026-12-09
**Status**: Draft
**Input**: A private LAN web app for French error-spotting and correction drills, curated from the learner's notes and conversations, with persistent error and progress tracking.

## Clarifications

### Session 2026-12-09

Previously confirmed during discovery: both home actions; spotting and fixing as separate steps, each with one hint and retry; private LAN access with one username/password; assistant additions without approval; seed content from current notes. No further blocking product questions identified. Operational defaults are documented in the plan, not treated as user preferences. The learner subsequently selected Vue and TypeScript; the implementation plan records this technical constraint.

## User Scenarios & Testing

### User Story 1: Start a private practice session (P1)

As the learner, I want to sign in from a computer or phone on my home network and start a drill without choosing what to study first.

**Why this priority**: Easy access makes the queue useful, and the learning history is private even on the LAN.

**Independent test**: Sign in from a second LAN device, select Start Practice and complete the first available seeded drill. Confirm a signed-out visitor cannot access the same content.

1. **Given** valid credentials, **when** I sign in from a LAN device, **then** I see Start Practice and Choose a Topic.
2. **Given** both due and new drills, **when** I start practice, **then** the session includes both, prioritizing due reviews. If one group is empty, the other can be used on its own.
3. **Given** no active session, **when** someone requests protected content, **then** neither drills, answers nor history are disclosed.

### User Story 2: Spot and correct an error (P1)

As the learner, I want to select the error and then type the fix, so I can learn whether I struggled to notice it, correct it, or both.

**Why this priority**: This is the core exercise and the basis of meaningful progress data.

**Independent test**: Complete a drill on desktop and by touch on a phone. Exercise first-try success, success on retry, and both retries exhausted.

1. **Given** an unseen prompt with one targeted error, **when** I select its word or phrase correctly, **then** the correction stage opens without revealing the answer.
2. **Given** an incorrect spot selection, **when** I submit it, **then** I see a spot hint and can retry once. If the retry fails, the app highlights the target and opens the correction stage.
3. **Given** the correction stage, **when** I submit an incorrect replacement, **then** I see a correction hint and can retry once. After a correct submission or a failed retry, I see the corrected sentence and explanation.
4. **Given** the app revealed the error location, **when** I correct it without a correction hint, **then** the record shows that I did not spot it and that I fixed it on the first correction try, with the location flagged as revealed.

### User Story 3: Choose a topic and see progress (P2)

As the learner, I want to practise a specific topic and see where I still need work.

**Why this priority**: Topic practice supplements the mixed queue, and separate stage results make progress actionable.

**Independent test**: Complete test drills from two topics, with mixed outcomes. Confirm topic filtering and separate spotting and fixing results after signing out and back in.

1. **Given** active drills in multiple topics, **when** I choose one, **then** only drills tagged with that topic are served in that session.
2. **Given** attempts with different outcomes, **when** I view progress, **then** I see by skill what is due, recent mistakes with explanations, and first-try versus hinted or revealed outcomes without inflating first-try counts.
3. **Given** a missed rule and another eligible drill on the same skill, **when** that skill comes due, **then** the scheduler prefers a different sentence over repeating the missed item.

### User Story 4: Add drills directly to the queue (P2)

As the learner, I want the assistant to add drills from our lessons, chats, questions and direct requests without a separate approval step.

**Why this priority**: The queue stays useful only if it reflects what I am learning now.

**Independent test**: Load the starter content twice; then add an assistant-authored drill and find it in its topic without any extra approval.

1. **Given** the starter content curated from existing notes, **when** it is loaded, **then** 12 new drills are available, with no fabricated historical attempts, errors or scores. Loading the same content again does not duplicate items.
2. **Given** authorized assistant-authored content, **when** a valid drill is added, **then** it appears in the queue and under its topic without learner approval. An invalid drill is rejected without becoming visible.
3. **Given** a correct phrase the learner asked about, **when** it inspires a drill, **then** its source is recorded as a question or lesson example, not a mistake by the learner.

### Edge Cases

- An empty queue or topic shows an explicit empty state; it does not manufacture drills or pretend practice occurred.
- A correction can replace a word or phrase, remove an extra word, or join an elided article to the next word. Intentional deletion is a submission distinct from an unanswered input.
- Straight and curly apostrophes are equivalent. Accents and meaningful hyphens are not silently dropped. Valid authored alternatives are accepted.
- Retrying a request after a connection failure must not duplicate a recorded submission or use an extra retry. If a submission is not saved, the app must not report it as saved.
- Editing a prompt must not retroactively change an old attempt's meaning or grading. Hiding a drill removes it from future sessions without deleting past results.

## Requirements

### Functional Requirements

- **FR-001**: The app MUST support one provisioned username/password account with sign-in and sign-out, no self-registration, and protected exercise, progress and data access. Passwords MUST NOT be stored or logged in plaintext.
- **FR-002**: The app MUST be usable on desktop and phone over the home LAN, including tap selection of error spans. V1 MUST NOT require or configure public internet exposure.
- **FR-003**: The home view MUST offer Start Practice and Choose a Topic. Mixed practice MUST prioritize due reviews while including new drills when both are available; chosen-topic practice MUST stay within that topic.
- **FR-004**: Each drill MUST present one natural French sentence with one intended error and support a spotting stage followed by a typed correction stage. The app MUST accept valid authored replacement fragments or their equivalent whole corrected sentence and support explicit deletion.
- **FR-005**: Each stage MUST allow one retry after the first wrong submission, with a stage-specific hint. Exhausting spotting reveals the location only. Completing or exhausting correction reveals the corrected sentence and explanation. Before these points the answer MUST NOT be exposed to the browser through ordinary prompt retrieval.
- **FR-005a**: From completed feedback, the learner MUST be able to view the same original question and return to the same correction without starting an attempt, resubmitting, or moving the queue. Question review is read-only and retains the original context and exercise cues. Listening review retains the audio, images, choices, and submitted selections.
- **FR-006**: The app MUST persist each submitted selection and answer, timestamp, exercise revision, stage verdict, retry number, and whether a hint or target location was shown. Requests MUST NOT double-count submissions on retransmission.
- **FR-007**: Progress MUST distinguish spotting from fixing, independent recall from assisted success, and unrecovered mistakes from successful retries. A first-try fix after a location reveal MUST remain distinguishable from an entirely independent drill. The app MUST show recent mistakes and reviews due by skill.
- **FR-008**: The review queue MUST schedule missed or assisted skills for later practice and prefer fresh sentences for the same skill when available. Session size and review intervals are to be selected and documented in planning.
- **FR-009**: Authorized assistant additions MUST accept structured drills derived from current notes, lessons, chat corrections, questions or direct requests, without live AI generation, live AI grading, or a learner approval step. The learner MUST be able to skip or hide an unwanted drill without scoring it.
- **FR-010**: The app MUST retain only relevant source excerpts and minimal source references, not full chat transcripts. A question or lesson example MUST NOT be recorded as an actual learner error. The starter import MUST be repeatable without duplication and MUST NOT create historical attempts or scores.
- **FR-011**: Learner history MUST persist across sessions and service restarts in the learner's existing MongoDB, isolated from unrelated data. Browser users MUST NOT receive database credentials or direct database access.

### Key Entities

- **Learner Account**: The one authorized learner and their sign-in session.
- **Skill**: A stable learning target and its topic classification.
- **Drill and Revision**: The prompt, optional context, target span, valid fixes, hints, explanation, skills, source classification, and availability.
- **Practice Attempt**: A sequence of spotting and correction submissions against an exact revision, with inputs, outcomes and assistance flags.
- **Source Example**: Minimal provenance categorized as actual correction, question, lesson example, or direct request; distinct from a scored attempt.
- **Skill Progress**: A summary derived from attempts, including recurring difficulties and review due dates.

## Success Criteria

- **SC-001**: On one desktop and one phone on the LAN, the learner can sign in and finish a seeded drill. Signed-out requests cannot read protected learner data or submit changes.
- **SC-002**: For both stages, acceptance tests show correct first tries, correct retries, and exhausted retries produce the matching result and no third attempt. Revealed-location fixes never count as independent success for the whole drill.
- **SC-003**: With two topics and both due and new fixtures, mixed practice serves both queue categories, while chosen-topic practice serves no out-of-topic drills. Recorded selections and answers survive a service restart.
- **SC-004**: Loading the starter set twice leaves exactly 12 starter drills and no synthetic attempts. One valid assistant addition appears without an approval step; an invalid addition does not.
- **SC-005**: Corrections for apostrophe equivalence, meaningful hyphens, elision, and explicit deletion pass representative acceptance tests. A duplicate submission does not create a second recorded answer.

## Assumptions and Scope

- V1 serves one learner in one home LAN. No public hosting, account registration, social features, or remote access setup.
- Only spotting and correction ship in V1. Dictation, fill-in-the-blank, free writing, and automated grading of open-ended answers are out of scope.
- Starter content is `content/starter-drills.fr.json`. Existing notes remain unchanged. No wholesale migration of old scores or chat history, and no Kwiziq, Duolingo, or Anki sync in V1.
- Planning will choose the frontend and backend stack, secure LAN access details, how the assistant submits authorized additions, review scheduling defaults, and the detailed test plan.
