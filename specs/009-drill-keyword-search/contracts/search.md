# Drill Search

`GET /api/drills/search?q=<keywords>&page=<positive integer>` requires a session. Cap `q` at 120 characters and page size at 20. Absent page defaults to 1. Return `{items, total, page, pages}`; clamp to the last page if necessary, and use page 1 of 1 for no results. Reject malformed parameters with 400. Blank/punctuation-only queries return zero items. Each item has `{id,label,type,prompt,questions}` where `questions` lists relevant public question prompts. Order follows the existing stable library order. No key, transcript, hint or explanation is returned.
