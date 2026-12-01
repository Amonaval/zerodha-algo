# Handover — Algo-X V1, continue after Step 4

Doc rule: CLAUDE.md "Documentation Sync Rule" — update CLAUDE.md, .product/*, MODULE_INDEX, USER_GUIDE and this file every session.

Read first: `CLAUDE.md`, `.plans/V1_EXECUTION_PLAN.md`, `.product/01_STATE.md` (stale: predates V1), `.engineering/MODULE_INDEX.md` (stale).

## Done (V1 plan)
- Step 1 nav regroup + "Research Priority" copy. Step 2 My Stocks watchlist + shared daily snapshot (`snapshot.service.js`, demo/live separated).
- Step 3 TODAY screen (committed 21cae40): `GET /api/today?profile=` (`backend/services/today.service.js`, `routes/today.routes.js`, mounted in `server.js`).
  - Snapshot entries now carry `prevState`/`prevCandleDate` (state at the previous close) so "what changed" works from one pull; old snapshots auto-refresh once.
  - "Needs attention" = HIGH/MEDIUM change only; LOW stays attached to the stock. `change-detection.service.js` exports `significanceFor`, `buildDetail`.
  - `client/.../IntelligenceHome.js`: market strip -> N need attention (Why?) -> M unchanged -> 3 research candidates (outside the watchlist) -> collapsed "More market detail" (Sectors card, Top Setups, Scan Summary, global What Changed; fetched lazily) -> Advanced tools tiles. Duplicates between the strip and the Sectors card were removed (NIFTY/BANK NIFTY/VIX/sentiment/recommendation live only in the strip).
  - USER_GUIDE section 22 added. Client builds (warnings only).

## Done in Step 4 (UNCOMMITTED)
- `today.service.js` now also returns `unchangedCount`, `asOf`, `previousAsOf`. Demo watchlist changes come from the deterministic mock candles (8 symbols -> DIXON, SBIN need attention), so no canned list needed.

## Not done / next
1. Browser check of Today / My Stocks not done. Step 4 not committed (user has not asked).
2. Step 5 brief + Telegram per profile (materiality gate, cap scanner hits <=3). Step 6 trust audit (regime text "reasonable edge" is unsupported). Step 7 sign-up/invite codes, `/api/events`, deploy.
3. Docs current through Step 4.

## Gotchas
- `DEMO_MODE=true` env did not force demo on a test server; use `POST /api/demo/mode {"enabled":true}`.
- Tests that add watchlist symbols modify `profiles/amol/watchlists.json` — revert after (`git checkout`).
- Never touch `.env` / `.kite_token`. Do not remove implemented UI without asking; collapse instead (user feedback this session).
- Client build takes ~5+ min; run it in the background.
