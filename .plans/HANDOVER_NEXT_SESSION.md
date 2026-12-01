# Handover — Algo-X V1, after Step 7 (code complete, not deployed)

Doc rule: CLAUDE.md "Documentation Sync Rule".

## Done
- Steps 1-6 committed (Step 6 = 76838bc).
- Step 7 (UNCOMMITTED): invite-code sign-up (`backend/routes/access.routes.js`, env `INVITE_CODES`), `POST /api/events` usage log, client `SignIn.js` + `usage.js` tracking (today_opened, why_clicked, stocks_added/removed), footer feedback link (`REACT_APP_FEEDBACK_URL`), Express serves `client/build`, 2 AM IST profile backup cron, `Dockerfile`, `scripts/usage-summary.js`. Client API base URLs now default to same-origin in production builds. Production builds require sign-in (dev defaults to `amol`).
- Backend verified on port 5055: wrong code, bad name, create + sample watchlist, re-sign-in, events whitelist, usage summary. Test profile removed.

## Not done
1. Real deploy to an always-on host; test Yahoo v8 from the host's IP (biggest risk). Docker build never run.
2. Client build/browser check of sign-in, Today, My Stocks. Real Telegram send untested.
3. Feedback form + the 10 post-use questions; `vix.service.js` advice-style recommendations still feed a Telegram alert.
4. Name-only sign-in = anyone with a code can open any name (accepted for trusted testers).

## Gotchas
- `POST /api/demo/mode {"enabled":true}` for demo. Restore `profiles/amol/watchlists.json` after tests; never touch `.env` / `.kite_token`; collapse, never delete UI. Client build ~5+ min.
