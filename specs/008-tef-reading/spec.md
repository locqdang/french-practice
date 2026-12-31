# TEF-style reading drills

## User story
A signed-in learner chooses Compréhension écrite or one of its topics, reads an original French document, and selects one of four choices per question. Submit once per document; show the score and a decisive text quote with the explanation only afterward. The learner can reread the question. Progress and review scheduling remain part of the existing drill system.

## Scope and acceptance
Cover five public TEF reading exercise families with two original documents per family: everyday documents, cloze, rapid comparison, professional/administrative, press. Not a timed full mock or official question bank; rapid comparison uses accessible text schedules instead of charts in this release. Reject duplicate answer choices, out-of-range keys and evidence not in the document. Hide answer keys before submission. Never create a learner attempt during the import. Preserve listening behavior and writing history.

## Verification
Unit test parsing, non-leakage, grading, evidence and progress. Verify protected HTTP attempt and submit via built desktop/mobile browser tests against disposable MongoDB. Test CLI import twice and topic visibility. Pause before deploying, then deploy the original four-file stack and import the pack only after server compatibility is live.
