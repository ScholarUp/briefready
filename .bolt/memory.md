# Project memory

## Product intent & audience

- **BriefReady**: converts a pasted client/project request into a structured brief, checklist, and clarifying questions.
- Audience: people who receive informal written requests and need to turn them into actionable, traceable documents.

## Brand personality & voice

- Transparent and traceable: every decision shows its source words, quotes, and reasons; status labels use both colour and words (accessibility-friendly).
- Honest about limits: unresolved items show "To be confirmed"; unverified quotes are flagged "Could not verify," not silently dropped.

## Visual design & UX direction

- Palette: navy / teal / off-white; serif headings.
- Paste-a-request screen with character count, sample requests, privacy notice.
- Review screen: original request beside decision list; selecting an item highlights its source words in the request; Accept/Reject for suggested defaults.
- Outputs in three tabs (Brief, Checklist, Questions), each editable, removable, copyable.
- Interactions: keyboard-accessible controls with visible focus, reduced-motion respected, double-submit blocking, pasted text preserved after errors.

## Decisions, constraints & rationale

- Stack: Vite + React; Supabase server function for AI; Groq as the AI provider (via `GROQ_API_KEY` / `GROQ_MODEL` secrets — never store key values here).
- Manual user edits are keyed by stable ids so they survive accept/reject actions.
- Quote verification is pure TypeScript: normalises whitespace, capitals, curly/straight quotes; word-boundary matching; highlight positions map back to original text. Failed quotes excluded from brief/checklist. A demo ("Test the quote check") runs the same verification code.
- App must not re-process the server's already-processed response.
- Error handling distinguishes: rate limit (with retry timing), timeout, network failure, missing API key, invalid AI output.
- Schema tests cover `goal`/`workType` fields; 27 tests passing, type check clean, production build succeeds.
- Per `.bolt/prompt`: follow its global instructions; no secrets in code/memory.

## Open questions & assumptions

- Supabase function deploy was blocked (tool reported "nothing to deploy" with zero functions listed — possibly stale tool state); retry needed.
- Groq secrets not yet configured; until deploy + secrets are done, Analyse shows "service not configured" instead of live results. Full flow with a real Groq call is unverified.
- Next step: deploy the server function, add Groq secrets, then verify end to end.