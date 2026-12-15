# Handover — Algo-X V1, release-audit pass (2 Dec 2026)

Doc rule: CLAUDE.md "Documentation Sync Rule". Audit basis: `DEPLOYMENT_AND_CLAUDE_FEEDBACK_PLAN.md`.

## Done this session (UNCOMMITTED)
- Per-profile token (`backend/middleware/profile-auth.js`, access.routes, client `activeProfile.js` interceptor). Verified locally: wrong/other token 401, delete/list 403, name reuse 409, `/today` without profile 401, orders 403.
- **Boot blocker fixed:** `DEMO_MODE=false` without Kite keys used to crash at startup. Now "broker-less live mode" (Yahoo only); ticker/strategy/radar/scanner/alerts not started (no error spam).
- Validation deploy: `render.yaml` (live, invite-only, ONE disk at /var/data via `PERSIST_DIR` + `scripts/docker-entrypoint.sh`); demo blueprint moved to `deploy/render.demo.yaml`; `/health` reports mode, profileAuth, snapshot.
- `scripts/yahoo-probe.js` (local: 12/12 OK, p95 ~0.7s).
- Snapshot drops today's forming candle before 16:00 IST; Today `freshness` + "Data delayed" banner; VWAP removed from daily change dimensions.
- Events: my_stocks_opened, attention_item_opened, return_session, attention_useful_yes/no, would_have_noticed_yes/no + the Yes/No prompt in Today.

## Not done / unverified
1. Real cloud deploy + `yahoo-probe.js` on the host + restart-persistence check (biggest remaining risk). Docker image never built. Client `npm run build` result: check `D:\AI\client-build.log`.
2. Browser check of sign-in -> Today -> Why -> usefulness prompt.
3. Telegram: Settings uses a non-existent `PATCH /api/profiles/:name/config`, so linking from the UI can't work (and `telegram_linked` is never emitted). Telegram is optional; fix or hide before promoting it.
4. Research candidates are empty in broker-less live mode (OpportunityService needs the scanner). Today hides the block; no replacement built.
5. Legacy `/api/paper-trade/quick` writes to `amol` and shared memory; closed in production by the guard (403) — the Advanced "paper trade from opportunity" tab will not work for testers. `/api/paper` (per-profile) is the supported path.
6. Feedback form + 10 post-use questions; `vix.service.js` advice-style text still feeds a Telegram alert; noise audit of "needs attention" (RSI-zone-only HIGH events) not done.
7. Lost-browser recovery = delete `profiles/<name>/auth.json` on the host.

## Gotchas
- Local live test: `NODE_ENV=production DEMO_MODE=false KITE_API_KEY= KITE_API_SECRET= INVITE_CODES=x PORT=5056 node backend/server.js` (starts slowly on Windows, ~20s). It writes `profiles/<name>` and `data/snapshots/live`; remove test profiles after.
- Never touch `.env` / `.kite_token`; collapse, never delete UI.

## Current handover — 15 Dec 2026 (supersedes historical UNCOMMITTED heading)
The prior V1 changes are present at baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. DS00 static audit complete; next DS01 High effort, see `.plans/DS00_UI_UX_TRANSFORMATION.md`. No runtime changes, tests, screenshots or deployment in DS00. Existing release verification items remain open. Retain MUI, avoid framework migration, preserve capabilities.

## Current handover — DS06 static review
Feature branch `ds01-ds06-ui-transformation` includes DS00–06 commits. Review `.plans/DS_IMPLEMENTATION_LOG.md` and `.plans/DS06_VALIDATION.md` first. Main unchanged. Build, browser visual checks and ECharts parity remain open. Do not interpret UI-level conservative Today copy as AX01 backend closure. Next: independent High-effort verification.

## Latest handover — DS07B–DS10 / AX01–05 / QA01
Source implementation on feature branch; main unchanged. Run local and CI verification, then browser, isolation and host gates per `.plans/QA01_RUNTIME_ACCEPTANCE.md`. No real credentials tested. Broker configuration `.plans/DS09_BROKER_SETUP.md`; owner reserved code required. EquitySaar working brand. Do not treat source commits as runtime approval.
