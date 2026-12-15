# EquitySaar — AI instructions

**Current authority:** AGENTS.md, .plans/HANDOVER_NEXT_SESSION.md, .product/03_NEXT_MISSION.md, .plans/MASTER_ROADMAP.md, ARCHITECTURE.md, DEVELOPER_GUIDE.md and .plans/TECH_MODERNIZATION.md. TECH01 Node26/24 → TECH02A/B CRA-to-Vite → TECH03 Express5 → TECH04A/B/C React/MUI, router decision, TanStack Query → TECH05A/B quality/security → MU01B–MU07 and existing DS/REL sequence. TECH06 selective Table/Virtual, incremental TS and chart parity later with DS14. Detailed .plans/TECH_MODERNIZATION.md; current stack unchanged until implementation. No Next.js/Start rewrite. Historical instructions below are reference only. No real orders, cloud mutation, deployment or main merge.

## Project Summary

A personal-use **Indian market intelligence and decision-support engine** built on top of Zerodha Kite Connect API. Two users: **amol** and **shailja** (see `profiles/` folder). Currently running in paper trading mode (no real money executes). Full-stack: Node.js/Express backend + React/MUI frontend.

The product reoriented in Nov 2026 from "algo trading platform" to answering four daily questions:
1. **What matters?** — What deserves attention today?
2. **Why?** — Why does this stock/setup matter?
3. **Evidence?** — Has this setup historically worked?
4. **What changed?** — What changed in my portfolio/watchlist?

See `ALGO_X_PRODUCT_REORIENTATION_AND_EXECUTION_PLAN.md` for the full strategic document.

## Always Read First

Before making any change, read:
- `.product/01_STATE.md` — what's built and working
- `.product/03_NEXT_MISSION.md` — what we're building next
- `.engineering/MODULE_INDEX.md` — where every file lives
- `.plans/MASTER_ROADMAP.md` — the active canonical plan and `.plans/HANDOVER_NEXT_SESSION.md` if present

## Documentation Sync Rule (MANDATORY — added Dec 2026)

Docs lagged the code for many sessions, so the next session worked from wrong context. **Before ending any session or committing, update every doc the change touches. A change is not done until these are current:**

1. `CLAUDE.md` — nav structure, mission/step status, architecture paragraph, "What Does Not Exist", any new rule or gotcha.
2. `.product/01_STATE.md` — what is built and working (new services, pages, endpoints, behaviour).
3. `.product/03_NEXT_MISSION.md` — mark the finished mission/step, state what is next and what is pending validation.
4. `.engineering/MODULE_INDEX.md` — every new/renamed/removed file (controller, route, service, util, component) with a one-line role.
5. `docs/USER_GUIDE.md` — section per feature (also required by the Feature Shipping Checklist).
6. `.plans/HANDOVER_NEXT_SESSION.md` — overwrite with done / not done / gotchas for the next session.

If a doc is stale for something you did not change, fix it anyway or list it in the handover. Never remove implemented UI without asking — collapse it instead. Never commit unless the user asks.

## Key Rules

1. **Never touch `.env` or `.kite_token`** — credentials live there
2. **Paper trading is on by default** — `profiles/amol/config.json` has `"paperTrading": true`
3. **Demo mode** — `isDemoMode()` in `backend/config/kite.config.js` checks `DEMO_MODE=true` in `.env`. It does NOT auto-detect absent `KITE_API_KEY`. When demo, market data comes from `backend/services/mock.service.js`
4. **Yahoo Finance is always live** — `FreeMarketDataService` fetches NIFTY/BANK NIFTY/VIX/sectors from Yahoo Finance v8 chart API with no auth, in both live and demo mode
5. **Two package.json files** — root (`backend/`) and `client/` (React). Run `npm run install:all` to install both.
6. **Profiles are JSON files** — `profiles/{name}/config.json`, `strategies.json`, `trades.json`, `watchlists.json`, `journal.json`

## Running the App

```bash
# Backend only (port 5000)
npm run dev

# Frontend only (port 3000)
npm run client

# Both together (recommended)
npm run dev:all

# Create a new profile
npm run create-profile
```

Access: Frontend http://localhost:3000 | Backend API http://localhost:5000 | Auth page http://localhost:5000/auth.html

## Architecture in One Paragraph

The backend is a single Express server (`backend/server.js`) that initializes 9 services at startup (plus shared singletons: SnapshotService, TodayService, PaperPortfolioService, PortfolioIntelligenceService, AttributionService): TickerService (Kite WebSocket), StrategyService (evaluates rules every second), VixService (fetches India VIX every 5 min), RadarService (scans order book imbalance every 2s), ScannerService (runs template-based scans on demand + background watch mode), HeatmapService (sector aggregation), AlertService (price/indicator watches), MorningBriefService (assembles daily intelligence brief from Yahoo Finance + scanner), and OpportunityService (multi-factor opportunity ranking). FreeMarketDataService is a singleton helper (not a started service) used by MorningBriefService. All services receive a shared Socket.io instance and broadcast real-time updates to the React client.

## Free Market Data — Yahoo Finance

`backend/services/free-market-data.service.js` fetches live data with no API key:

- **API**: `https://query2.finance.yahoo.com/v8/finance/chart/{SYMBOL}?interval=1d&range=1d`
- **Symbols**: `^NSEI` (NIFTY 50), `^NSEBANK` (BANK NIFTY), `^INDIAVIX` (India VIX), `^CNXIT`, `^CNXPHARMA`, `^CNXAUTO`, `^CNXFMCG`, `^CNXMETAL`, `^CNXREALTY`, `^CNXENERGY`
- **Cache**: 5-minute TTL to avoid hammering the free API
- **Resilience**: `Promise.allSettled` — per-symbol failures are logged but don't break the whole fetch
- **Note**: Yahoo Finance v7 quote API (`/v7/finance/quote`) returns 401 — do NOT use it. NSE allIndices times out. Use v8 chart only.
- Data is 15-minute delayed during market hours (standard for free feeds)

## Morning Brief

`backend/services/morning-brief.service.js` assembles the daily intelligence brief:

- **Market data** (NIFTY, BANK NIFTY, VIX, sectors): Yahoo Finance — always real, no Kite needed
- **Opportunities**: Kite scanner in live mode; `mock.getMorningBrief()` in demo mode
- **Full fallback**: if Yahoo Finance is unreachable, falls back to `mock.getMorningBrief()`
- **REST endpoint**: `GET /api/morning-brief` → `{ success, data: { generatedAt, date, dataSource, marketDataSource, nifty, bankNifty, regime, marketSentiment, breadth, sectorLeaders, sectorLaggers, topOpportunities, scanSummary, noSetup } }`
- **Cron**: fires at 9:00 AM IST Mon–Fri; calls `morningBriefService.assembleBrief()` and sends Telegram to each profile with notifications enabled
- Cross-service deps wired via `setVixService()`, `setHeatmapService()`, `setScannerService()`

## Navigation Structure (Updated Dec 2026 — V1 Step 1)

Historical nav reference: app is now provisionally titled **EquitySaar**. Navigation (`navSections` in `client/src/App.js`):

| Section | Items |
|---------|-------|
| (top) | Today (`/`) |
| My Stocks | My Stocks (`/my-stocks`), Portfolio (`/portfolio`), Alerts |
| Discover | Research Priority (`/opportunities`), Scanner, Order Radar, Sector Heatmap, Stock Filter |
| Advanced *(collapsible, auto-opens on its paths)* | Strategies, Backtest, Journal (incl. paper portfolio), History, Attribution, Dashboard (`/dashboard`) |
| Settings | Settings |

Items with `soon: true` render as disabled `<div>` with a "soon" Chip. The opportunity score is presented as **Research Priority** ("worth 5 minutes of research", not a buy/sell signal).

## Mission Status (Nov 2026)

| Mission | Description | Status |
|---------|-------------|--------|
| Mission 0 | Product reorientation — Algo-X branding, nav restructure, simulation disclaimers | ✅ Done |
| Mission 1 | Morning Brief — Yahoo Finance, REST endpoint, Telegram upgrade, Intelligence Home | ✅ Done |
| Mission 2 | Opportunity Ranking Engine — multi-factor score, explainable breakdown | ✅ Done |
| Mission 3 | Evidence Layer — Why This Stock evidence cards with signals, indicators, key levels | ✅ Done |
| Mission 4 | What Changed — categorical state-transition detection, WhatChangedCard | ✅ Done |
| Mission 5 | Real Historical Backtesting — Kite data, IS/OOS split, overfitting warning | ✅ Done |
| Mission 6 | Portfolio Intelligence — holding health, sector concentration, correlations | ✅ Done |
| Mission 7 | Strategy/Paper Trading integration with intelligence layer | ✅ Done |
| P1 / P2 | Performance Attribution, immutable entry snapshot, outcome analysis | ✅ Implemented (validation pending) |

## V1 Plan Status (Dec 2026) — see `.plans/V1_EXECUTION_PLAN.md`

| Step | Description | Status |
|------|-------------|--------|
| 1 | Nav regroup + Research Priority copy | ✅ Done |
| 2 | My Stocks watchlist + shared daily snapshot (`snapshot.service.js`) | ✅ Done |
| — | Paper portfolio with virtual money (`/api/paper`), per-page help panels, heatmap Yahoo fallback, demo/live data separation | ✅ Done |
| 3 | TODAY screen — `GET /api/today`, needs-attention / unchanged / research candidates | ✅ Built (committed; browser check pending) |
| 4 | What Changed on watchlist | ✅ Done — `/api/today` adds `unchangedCount`, `asOf`, `previousAsOf` on top of snapshot `prevState` diff |
| 5 | Per-profile brief + Telegram with materiality gate (`profile-brief.service.js`, `GET /api/today/brief-preview`) | ✅ Built (Telegram delivery untested live) |
| 6 | Trust audit (unsupported claims, labels, footer) | ✅ Done (footer in `App.js`, VIX regime copy descriptive) |
| 7 | Sign-up/invite codes, `/api/events` usage log, Dockerfile/backup | Built; release-audit fixes done 2 Dec (per-profile token, broker-less live boot, validation `render.yaml`, freshness banner). Not yet deployed — next: deploy + `scripts/yahoo-probe.js` on host |

**Today screen / snapshot model:** `snapshot.service.js` writes `data/snapshots/{demo,live}/YYYY-MM-DD.json` (union of all watchlists + holdings; Yahoo v8 daily candles live, deterministic mock in demo). Each entry has `state` (latest close) and `prevState` (previous close). `today.service.js` diffs them: HIGH/MEDIUM change = "needs attention", else "unchanged"; LOW changes never surface a stock alone. Active profile comes from `client/src/services/activeProfile.js` (localStorage, default `amol`). Today page keeps the old Morning Brief/Top Setups/Scan Summary/What Changed cards under a collapsed "More market detail" section.

## ⚠️ Integrity Warning — Backtesting & Win Rates

- **Backtesting engine uses synthetic OHLCV** in demo mode. The Backtest page now shows a prominent `SIMULATION / ILLUSTRATIVE ONLY` warning.
- **Strategy library win rates** (65%, 68%, etc.) are hardcoded, not evidence-backed. They are labelled "(illustrative)" in the UI.
- Do NOT present these numbers as real historical performance without replacing them with genuine backtested results.

## What Does NOT Exist Yet

- An actual hosted deployment (Dockerfile + validation `render.yaml` exist, never run on a host)
- Full authentication (only a per-profile secret token in production; `PROFILE_AUTH`)
- Group dashboard / leaderboard
- Real money execution (paper trading only)

## Coding Conventions

- Backend: CommonJS (`require/module.exports`), no TypeScript
- Frontend: React functional components + hooks, Material-UI v5
- Services are classes instantiated in `server.js`; controllers are thin wrappers
- Indicators live in `backend/services/indicators.service.js` — add new ones there
- Scan templates live in `backend/config/scan-templates.js` — array of condition objects

## Demo / Live Data Separation (Rule Added Dec 2026)

Sample data must never appear in live mode. Profile data files are mode-aware via `backend/utils/profile-paths.js`: demo reads/writes `trades.demo.json`, `holdings.demo.json`; live uses `trades.json`, `holdings.json` (empty by default). Snapshots live in `data/snapshots/{demo,live}/`. Never read `profiles/*/trades.json` directly — use the helper. Live code paths must not fall back to `mock.service`. The runtime toggle (`demo.controller.js`) resets MemoryStore, ticker, scanner and caches; any new cached/stateful service must be reset there.

## Validation vs Demo Environment (Rule Added Dec 2026)

`render.yaml` = real-user VALIDATION (`DEMO_MODE=false`, no Kite keys, invite-only, `LOCK_DEMO_MODE=true`, one disk at `PERSIST_DIR`). `deploy/render.demo.yaml` = demo. `DEMO_MODE=false` without Kite credentials is "broker-less live mode": Yahoo daily data only, ticker/strategy/radar/scanner/alerts not started. In production every request naming a profile needs its `X-Profile-Token` (`backend/middleware/profile-auth.js`); new profile-scoped routes must name the profile in path/query/body, and owner-only POST/PUT/DELETE routes are closed by default.

## Feature Shipping Checklist (Rule Added Nov 2026)

Every new feature **must ship with**:

1. **MockService extension** — if the feature uses market data, prices, volumes, or depth, add scenario-biased data to `backend/services/mock.service.js` so it fires correctly in demo mode without a real Kite API key.
2. **User guide entry** — add a section to `docs/USER_GUIDE.md` covering: what the feature does, how to use it, what to test in demo mode, and any config needed.

This rule ensures the app is always fully testable on market holidays and without Kite credentials.

---

## .plans/ Folder Convention

Strategic review plans are saved to `.plans/` for reference. They are **not** read by default AI context. Only read them when doing a strategic review. Copy interesting plans there after approval.

## Known Issues Fixed (Nov 2026)

1. **VIX was broken** — `vix.service.js` now uses Kite Connect API as primary source. NSE is fallback only. Demo mode generates randomized VIX.
2. **Sector mapping was empty** — `backend/config/sector-mapping.js` was entirely commented out. Now has full 50+ stock SECTOR_MAP.
3. **Morning Brief showed "Could not load brief"** — root cause: `isDemoMode()` returns `false` when `KITE_API_KEY` is absent but `DEMO_MODE=true` is not in `.env`. Fix: `MorningBriefService` now uses Yahoo Finance as primary source regardless of mode; no longer depends on Kite services being initialized.
4. **Yahoo Finance v7 returns 401** — switched to v8 chart API (`/v8/finance/chart/{SYMBOL}`). NSE allIndices was also dropped (times out, requires session cookies).

## Scan Watchdog (Added Nov 2026)

The scanner now has a background watch mode:
- `POST /api/scanner/watch/:templateId` — start watching a template
- `DELETE /api/scanner/watch/:templateId` — stop watching
- `GET /api/scanner/watching` — list active watches
- Socket.io event `scanner:new_match` fires when a stock newly matches a watched template
- Telegram alert sent with RSI, volume, VWAP, Radar score, VIX condition, sector
- Morning brief cron fires at 9:00 AM IST Mon–Fri via `morningBriefService.assembleBrief()`

## Security Notes

- `strategy.service.js` uses `new Function()` for custom conditions — **never** expose this to HTTP endpoints, it's an RCE risk
- Cross-service wiring uses `setXService()` injection pattern to avoid circular requires

## UI transformation (DS00, 15 Dec 2026)
Retain MUI; improve product-owned theme, typography, layout, shared financial components and chart consistency. Active plan: `.plans/DS00_UI_UX_TRANSFORMATION.md`. Next DS01 foundation and visual baseline, then DS02–05; correctness, security, persistence and analytics remain pilot gates. One commit per mission. No runtime changes in DS00.

## DS01–06 implementation status (15 Dec 2026)
MUI theme and shared primitives are now under `client/src/design-system/`, with responsive shell and page updates. Branch `ds01-ds06-ui-transformation`; review `.plans/DS_IMPLEMENTATION_LOG.md` and `.plans/DS06_VALIDATION.md`. ECharts and packaged Inter deferred; runtime acceptance pending. Do not release or merge without verification. AX01–05 remain pre-pilot gates.

## Current handover / runtime plan
Working display name EquitySaar (not cleared). Active branch `ds01-ds06-ui-transformation`. See `.plans/DS_IMPLEMENTATION_LOG.md`, `.plans/DS09_BROKER_SETUP.md`, `.plans/QA01_RUNTIME_ACCEPTANCE.md`. Run independent High-effort verification; no actual broker connection, order execution, Telegram delivery or deployment without explicit approval. Keep one commit per coherent mission. No merge before gates.

## QA02 closure and next mission
CI run [49548506209](https://github.com/Amonaval/zerodha-algo/actions/runs/49548506209) at `83f373fba05f92a266724d0c4f41ad381b5da021` succeeded on Node 20.20.2 / npm 10.8.2: root and client npm ci, verify:local, backend tests 10/10, frontend Jest 4/4 (2 suites), CRA optimized build compiled successfully. The earlier YAML and ESLint failures are resolved on that revision. The previous syntax scan could fail open; this closure changes it to propagate failures and explicitly sets CI=true for the build. Two isolated regression tests passed locally on Node 22.16.0 (stub npm, real node --check). Full CI on the closure commit must be checked before MU00; no browser, host, live broker, or independent full local validation performed (GitHub DNS unavailable in container).

Install logs report root 28 advisories (9 moderate, 15 high, 4 critical) and client 100 (5 low, 54 moderate, 37 high, 4 critical). Counts are not exploitability findings. Track QA02S: obtain npm audit --json and npm audit --omit=dev --json for both packages, classify shipped/runtime/build-only dependency paths, verify applicability, fix or document residual risks with evidence; no blind audit fix --force. Triage during MU00 before dependency changes; resolve or explicitly review applicable high/critical risks before public pilot. Browserslist staleness and Actions Node 20 deprecation remain maintenance items.

MU00 (Medium) — architecture/migration spike; start only after confirming closure-commit CI is green. Inventory profile-scoped files, routes, cron, socket and caches; plan verified UUID ownership, migration manifest/counts/checksums, recovery and rollback; review current official Supabase guidance and security skill, no cloud mutations or live data transfer. QA02S audit triage is a companion task; MU01 follows only after MU00 design and explicit configuration approval where needed.

## Current checkpoint (supersedes older QA02 notes)
QA02 CI 49550301270 passed, backend 12/12, frontend 4/4, strict build. MU00 source design in .plans/MU00_ARCHITECTURE.md. QA02S evidence workflow and review instructions in .plans/QA02S_DEPENDENCY_TRIAGE.md; verify latest run. Supabase auth/storage not implemented. New sessions normally after 3–5 coherent missions; record exact evidence and next mission.
