# Handover — Algo-X V1, continue after Step 5

Doc rule: CLAUDE.md "Documentation Sync Rule" — update all docs every session.

## Done
- Steps 1–4 committed (Step 4 = b22e7fc).
- Step 5 (UNCOMMITTED): `backend/services/profile-brief.service.js` (`buildBrief`, `previewFor`, `sendAll`); `server.js` 9:00 IST cron now calls `sendAll()`; `GET /api/today/brief-preview?profile=` (no send). Gate: full brief only on HIGH/MEDIUM changes, else one quiet line, empty list sends nothing. Research capped at 3. Verified in demo via preview; real Telegram send NOT tested.

## Next
1. Step 6 trust audit (regime `recommendation` text "reasonable edge" is unsupported; old `sendMorningBrief` in telegram.service still exists but unused by cron). Step 7 sign-up/invite codes, `/api/events`, deploy.
2. Browser check of Today / My Stocks still pending.

## Gotchas
- Use `POST /api/demo/mode {"enabled":true}` for demo; `DEMO_MODE` env doesn't force it.
- Tests that edit `profiles/amol/watchlists.json` must restore it (`git checkout`) — don't `process.exit` before the restore.
- Never touch `.env` / `.kite_token`. Never remove UI; collapse it.
- Client build ~5+ min; run in background.
