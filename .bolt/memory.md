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
- Review screen: original request beside decision list; selecting an item highlights its source words; Accept/Reject for suggested defaults.
- Outputs in three tabs (Brief, Checklist, Questions), each editable, removable, copyable.
- Keyboard-accessible controls with visible focus, reduced-motion respected, double-submit blocking, pasted text preserved after errors.
- UI must not change during backend work (explicit constraint).

## Decisions, constraints & rationale

- Stack: Vite + React frontend; **Express (Node.js + TypeScript) backend** at `server/index.ts` with `POST /api/analyze` — migrated from a Supabase Edge Function, which has been fully removed (code, config, env vars).
- Backend preserves prior behaviour exactly: two Groq calls, JSON Schema output, Zod validation, retry-once, quote check, and identical error messages.
- Groq config via `.env` (`GROQ_API_KEY`, `GROQ_MODEL` default `openai/gpt-oss-120b`); key never exposed to browser or logs. `.env.example` provided without real values.
- Request hardening: 32 KB body limit, per-IP rate limit (10/min), JSON error responses even for malformed bodies (custom Express error handler added after smoke test found HTML errors).
- Express 5 quirk: `"*"` route path rejected; use middleware fallback for SPA/static serving instead.
- Dev: Vite proxies `/api` to Express; `npm run dev` starts both. Production: Express serves `dist` (`npm start`).
- Manual user edits keyed by stable ids to survive accept/reject.
- Quote verification is pure TypeScript (whitespace/capital/quote normalisation, word-boundary matching, highlights mapped to original text); failed quotes excluded from brief/checklist. Failed-quote highlighting logic ported unchanged.
- App must not re-process the server's already-processed response.
- Error handling distinguishes: rate limit (with retry timing), timeout, network failure, missing API key, invalid AI output.
- Verified after migration: 27/27 tests, typecheck clean, production build succeeds; smoke-tested endpoint paths (malformed JSON, oversized bodies, short/long text, missing key) and production static serving. No UI files touched.

## Open questions & assumptions

- **Live end-to-end analysis unverified**: no Groq API key configured, so the two real AI calls and full happy-path response remain untested. User must create `.env` from `.env.example` with a real key.
- Dev-proxy flow through the browser UI is verified by code/build only, not clicked through.
- Next step: configure real `GROQ_API_KEY`, then verify the full analyse flow end to end.