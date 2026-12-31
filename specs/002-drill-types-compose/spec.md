# Feature Specification: More drill formats and Compose

## User stories and acceptance

1. As the learner, I can fill one missing word or phrase, with a French sentence and optional context. After my first miss I get a hint and one retry; after success or the second miss I get the complete sentence and explanation. No spotting step.
2. As the learner, I can conjugate a named infinitive for a specified tense in a sentence. The same retry and feedback rules apply. I can practise either new format on purpose or leave mixed practice enabled.
3. As the operator, I can build and start the app with Docker Compose while keeping the existing MongoDB on rasp and account configuration outside the image. By default only the host can reach the application port. No database migration or new MongoDB service in production Compose.

## Requirements

- **FR-201**: Add typed fill-in-the-blank and verb conjugation, with deterministic grading, accents preserved, and no answer leakage before grading permits it.
- **FR-202**: Keep existing spot-and-correct content and attempt snapshots readable without migration; score spotting only for drills that actually have that stage. All three formats retain attempt history and use the review scheduler.
- **FR-203**: Offer format filtering for mixed and topic practice. Provide authored French starter exercises for each new format.
- **FR-204**: Compose must reuse the existing private runtime configuration and external MongoDB, publish only loopback by default, and support an app health check. Account credentials remain configuration-backed; MongoDB continues to hold hashed session tokens and learning records.

## Success criteria

- **SC-201**: In a real browser, complete both new formats and see feedback and tracked progress. Existing error spotting continues to pass existing tests.
- **SC-202**: Import both packs twice in disposable MongoDB and observe stable identities and no added history; exercise a filtered queue and verified attempt.
- **SC-203**: Build and launch production Compose against a disposable database, confirm health, verify login and an authenticated queue, and confirm loopback binding. Do not change or launch production before deployment approval.
