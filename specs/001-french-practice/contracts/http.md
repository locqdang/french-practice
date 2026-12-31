# HTTP and content contract

Same-origin JSON for all API writes. Errors `{error}`. UI fetches cookie-protected data. `GET /api/session` returns `{authenticated}`; `POST /api/login` `{username,password}`; `POST /api/logout` `{}`. Login/logout return session state. `GET /api/topics` returns `{topics:[{skill,label,count}]}`.

- `GET /api/queue` or `?skill=slug` gives `{items:[{id,skill,label,kind}]}`. No answer material. The browser advances or skips within the returned list.
- `POST /api/attempts` with `{drillId}` starts an attempt and returns `{id,prompt,context?,tokens:[{text,start,end}],stage:"spot",version:0}`. Token offsets use JS string indices. Spot selects an inclusive token range from first token start to last end; punctuation is not required around the target.
- `POST /api/attempts/:id/submit` with `{requestId,version,start,end}` while spotting or `{requestId,version,answer}` while fixing. For deletion use `answer:""` via explicit UI control. Returns `{stage,version,hint?,target?:{start,end},corrected?,explanation?,message}`. `target` appears only after successful/exhausted spotting, so the fix UI can display the span; `corrected` only on done. Idempotent replay returns the originally saved result. A stale different token returns 409.
- `POST /api/drills/:id/hide` with `{}` removes from future queues; `GET /api/progress` returns `{skills:[{skill,label,attempts,spotFirst,fixFirst,independent,dueAt}],recent:[{skill,label,prompt,answer,corrected,explanation,at,spot,fix}]}`.
- `npm run import -- path/to/file.json`: local-only, accepts the versioned root shape in `content/starter-drills.fr.json`; validates the full batch before any writes. No HTTP import endpoint.
