# Implementation Plan: Drill Keyword Search

**Date**: 2026-12-31 | **Spec**: [spec.md](spec.md)

## Summary and technical context

Use the existing Node 24, Express, Vue, TypeScript, and MongoDB stack. Add an authenticated read-only search route and a search panel that opens a selected drill through the existing attempt endpoint. No new libraries or migrations. No new constitution rules apply (project constitution is an untouched template).

## Design

- `src/search.ts`: normalize and match all learner-visible question fields, including reading passages and choice labels. Paginate and preserve the prompt-only preview contract. Match listening transcripts server-side as the text of the spoken stimulus, but keep the transcript and any excerpts out of the search response. Do not index grading fields.
- `src/app.ts` and `src/contracts.ts`: bounded query validation and response contract. Use the current content store; never read attempt history during search.
- `web/App.vue` and `web/formats.css`: French search view and single-drill practice return. Preserve search state during navigation, clear it on sign-out.
- Generic existing server errors only; do not log search keywords or drill contents.

## Verification

Write failing integration assertions for authentication, matching, paging, response shape and zero writes before implementation. Exercise desktop keyboard and mobile interaction from search to practice and back. Run lint, typecheck/build, unit, integration and Playwright on disposable MongoDB. Pause before committing or deploying.
