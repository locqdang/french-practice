# Feature Specification: Drill Keyword Search

**Created**: 2026-12-31

**Status**: Implemented

**Input**: Add a keyword search to look up French drill questions.

## User Scenarios & Testing

### US1: Find a question and practise it (P1)

As a signed-in learner, I can search across drill formats and open the matching exercise without navigating a theme queue.

1. Given a reading exercise with “entrée” in its question, searching for “ENTREE” returns the exercise with the matching question visible.
2. Given several keywords, in any order, all must be present in the exercise's searchable content. Apostrophe and hyphen variants do not change the match.
3. Given no matching exercise, show a French empty-state message. Blank searches do not list the library. Paged results remain reachable without changing the query.
4. Given a result, opening it starts the exact drill (the complete exercise for multi-question packs). Skipping or completing it returns to the search results. Searching by itself does not affect progress.
5. Given keywords found only in the reading passage or a multiple-choice option, return the exercise without showing the passage, options, or correction in search results.

## Requirements

- **FR-001**: Match the full question as presented to the learner: prompt, context, topic, conjugation cues, reading passage, spoken listening excerpt, subquestions, and all multiple-choice labels including image descriptions. Match keywords across these fields, ignoring case, accents and punctuation differences.
- **FR-002**: Search requires sign-in. Hidden exercises, answer keys, typed solutions, explanations, and hints are excluded from matching and previews. Treat every displayed answer option the same regardless of correctness. Use listening transcripts only to match spoken words; never include transcript text or snippets in search responses.
- **FR-003**: Results show the format, topic and prompt preview; long lists are paged. Search is independent of the home practice-format selector.
- **FR-004**: Use the normal practice and correction flow for a selected drill, then return to the same search.

## Success Criteria

- **SC-001**: On desktop and touch, a learner can find and open an existing question from Home in three actions: open search, submit keywords, open result.
- **SC-002**: Signed-out, hidden and answer-only fixtures yield no exposed content; a read-only search creates zero attempts.

## Assumptions

Search covers drills, not writing assignments or past submitted answers. It is literal keyword matching, not semantic search. Verify with matching logic, authenticated API and desktop/touch browser tests.
