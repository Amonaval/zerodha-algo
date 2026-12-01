# Handover — Algo-X V1, continue after Step 6

Doc rule: CLAUDE.md "Documentation Sync Rule" — update all docs every session.

## Done
- Steps 1–4 committed (Step 4 = b22e7fc).
- Step 5 (UNCOMMITTED): `backend/services/profile-brief.service.js` (`buildBrief`, `previewFor`, `sendAll`); `server.js` 9:00 IST cron now calls `sendAll()`; `GET /api/today/brief-preview?profile=` (no send). Gate: full brief only on HIGH/MEDIUM changes, else one quiet line, empty list sends nothing. Research capped at 3. Verified in demo via preview; real Telegram send NOT tested.

## Step 6 (UNCOMMITTED)
- Footer in `client/src/App.js`; VIX regime text reworded in `morning-brief.service.js` + `mock.service.js` (`vix.service.js` recommendations still advice-style, used by strategy/Telegram alert at telegram.service ~240 — review); Attribution wording softened. Client not rebuilt/browser-checked.

## Next
1. Step 7 sign-up/invite codes, `/api/events`, deploy.
2. Browser check of Today / My Stocks still pending.

## Gotchas
- Use `POST /api/demo/mode {"enabled":true}` for demo; `DEMO_MODE` env doesn't force it.
- Tests that edit `profiles/amol/watchlists.json` must restore it (`git checkout`) — don't `process.exit` before the restore.
- Never touch `.env` / `.kite_token`. Never remove UI; collapse it.
- Client build ~5+ min; run in background.
