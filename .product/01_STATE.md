# Current state — EquitySaar (15 Dec 2026)

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.

Baseline 7576375: CI [49554165652](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165652) green on Node22.23.5/npm10.9.9; both npm ci, syntax, backend 21/21, frontend 4/4, strict CRA build. [Audit 49554165775](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165775) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod). No browser/host/container acceptance.
Current source: responsive MUI, lazy screens, brokerless daily mode, opt-in encrypted profile broker, conservative Today, scoped file writes and paper ledger. Local broker connection user-reported; broader acceptance pending. MU00 design complete; MU01A mock identity guard verified but unmounted, hosted disabled. QA02S residuals open. TECH00 documentation/plan; TECH01 closed; TECH02B next. TECH01 Node26/24 → TECH02A/B CRA-to-Vite → TECH03 Express5 → TECH04A/B/C React/MUI, router decision, TanStack Query → TECH05A/B quality/security → MU01B–MU07 and existing DS/REL sequence. TECH06 selective Table/Virtual, incremental TS and chart parity later with DS14. Detailed .plans/TECH_MODERNIZATION.md; current stack unchanged until implementation. No Next.js/Start rewrite.

---
## Historical reference (prior sections; current summary above and master roadmap take precedence)

# Current State — What's Built and Working

*Last updated: 1 Dec 2026 — through V1 Step 7 (access, usage events, deploy files). Older sections below describe Nov 2026 missions; the V1 section is the newest.*

## Product Direction (Updated Nov 2026)

The product is reorienting from "algorithmic trading platform" to **"personal Indian market intelligence and decision-support engine."**

The four north-star questions Algo-X must answer:
1. **What matters?** — What deserves my attention today?
2. **Why?** — Why does this stock/setup matter?
3. **Evidence?** — Has this setup historically worked?
4. **What changed?** — What changed in my portfolio/watchlist?

Existing modules (scanner, radar, strategy, heatmap, paper trading) are **preserved** as a secondary Advanced Trading layer. They are not the primary product entry point.

See `ALGO_X_PRODUCT_REORIENTATION_AND_EXECUTION_PLAN.md` for the full strategic document.

---

## ⚠️ Integrity Issue (Must Fix Before Claiming Historical Evidence)

- **Backtesting engine uses synthetic OHLCV** in demo mode but displays real-looking metrics (win rate, Sharpe, profit factor) without a clear `SIMULATION / ILLUSTRATIVE ONLY` label. This violates the product trust requirement (§13 of reorientation doc).
- **Strategy library win rates are hardcoded** (65%, 68%, 72% etc.) — these are not evidence-backed. They must either be removed or labelled as illustrative.

---

## Status: Paper Trading Mode, All Services Running

The platform is fully functional in demo/paper trading mode. No real money executes. Both profiles (amol, shailja) are set to `paperTrading: true`.

---

## ✅ Built and Working

### Backend Services

| Service | File | What It Does |
|---------|------|--------------|
| TickerService | `backend/services/ticker.service.js` | Connects to Kite WebSocket for real-time price data; falls back to mock in demo mode |
| StrategyService | `backend/services/strategy.service.js` | Evaluates active strategies every second, generates buy/sell signals |
| OrderService | `backend/services/order.service.js` | Routes orders to paper trading or real Kite API based on profile config |
| PaperTradingService | `backend/services/paper-trading.service.js` | Simulates trade execution with slippage + brokerage on virtual ₹1L capital |
| VixService | `backend/services/vix.service.js` | Fetches India VIX from NSE every 5 min; adjusts stop-loss, take-profit, quantity |
| RadarService | `backend/services/radar.service.js` | Scans order book depth every 2s; surfaces stocks with ≥30% buyer imbalance |
| ScannerService | `backend/services/scanner.service.js` | Runs template-based scans (5 built-in templates) on demand or scheduled |
| HeatmapService | `backend/services/heatmap.service.js` | Aggregates price change by sector for sector heatmap |
| AlertService | `backend/services/alert.service.js` | Watches price/indicator conditions; triggers Telegram or socket alerts |
| ProfileService | `backend/services/profile.service.js` | Reads/writes JSON profiles; each user has isolated strategies, trades, config |
| TelegramService | `backend/services/telegram.service.js` | Sends trade executed, stop-loss, target, daily summary notifications |
| KiteService | `backend/services/kite.service.js` | Wraps Kite Connect SDK; uses MockService when demo mode is on |
| MockService | `backend/services/mock.service.js` | Provides simulated market data when no Kite API key is configured |
| MemoryStoreService | `backend/services/memory-store.service.js` | In-memory price/order history cache for indicators |

### Technical Indicators (all in `backend/services/indicators.service.js`)

| Indicator | Function |
|-----------|----------|
| RSI (14) | `calculateRSI(prices, period)` |
| SMA | `calculateSMA(prices, period)` |
| EMA | `calculateEMA(prices, period)` |
| VWAP | `calculateVWAP(data)` — resets daily |
| MACD (12/26/9) | `calculateMACD(prices)` — returns macd, signal, histogram |
| Stochastic RSI | `calculateStochasticRSI(prices)` — returns value, overbought/oversold flags |
| Bollinger Bands (20, 2σ) | `calculateBollingerBands(prices)` — upper, middle, lower |
| ATR (14) | `calculateATR(ohlc)` |
| OBV | `calculateOBV(data)` |
| Buyer/Seller Ratio | `calculateBuyerSellerRatio(depth)` — from order book depth |
| Support/Resistance | `detectSupportResistance(prices)` — recent high/low |
| Volume Change % | `calculateVolumeChange(current, avg)` |

### Frontend Pages (React, MUI dark theme)

| Page | Route | Component | What It Shows |
|------|-------|-----------|---------------|
| Dashboard | `/dashboard` | `Dashboard.js` | Watchlist with live prices, indicators, strategy signals |
| Stock Filter | `/filter` | `StockFilter.js` | Filter stocks by RSI, volume, buyer ratio, price range |
| Strategies | `/strategies` | `StrategyBuilder.js` | Create, activate, deactivate, delete strategies |
| Trade History | `/trades` | `TradeHistory.js` | All executed trades (paper + real) with P&L |
| Order Radar | `/radar` | `RadarDashboard.js` | Real-time list of stocks with buyer imbalance |
| Scanner | `/scanner` | `StockScanner.js` | Run pre-built or custom condition scans |
| Heatmap | `/heatmap` | `SectorHeatmap.js` | Sector performance grid |
| Alerts | `/alerts` | `AlertManager.js` | Create/manage price and indicator alerts |
| Settings | `/settings` | `Settings.js` | Profile selector, paper trading dashboard, strategy library, Telegram config |

### Strategy Library (10 pre-built, in `backend/config/default-strategies.js`)

1. RSI Oversold Reversal — RSI < 30, Low risk, 65% win rate
2. Golden Cross Momentum — SMA20 > SMA50 crossover, Medium risk, 58%
3. VWAP Breakout — Price above VWAP with volume, Medium risk, 62%
4. Morning Gap Up — 2%+ gap at open, High risk, 57%
5. Support Bounce — Price at support with confirmation, Low risk, 68%
6. Volume Spike Catcher — Volume > 2x average, High risk, 53%
7. Trend Following — Trailing stop on strong trends, Medium risk, 55%
8. Mean Reversion — Fade extreme moves, Low risk, 72%
9. Resistance Breakout — Price breaks above resistance, Medium risk, 57%
10. Intraday Scalper — Quick 0.5–1% profits, High risk, 63%

### Scanner Templates (in `backend/config/scan-templates.js`)

1. Momentum Burst — RSI > 60, volume > 1.5x avg, price > VWAP
2. Oversold Reversal Candidate — RSI < 35, buyer ratio > 1.2
3. Volume Breakout — Volume > 2x average
4. VWAP Reclaim — Price > VWAP, buyer ratio > 1.0
5. Weak Hands Exit — RSI > 70, buyer ratio < 0.7 (short/exit signal)
6. StochRSI Oversold — StochRSI < 20, RSI < 45, buyer ratio > 1.0 *(Added Nov 2026)*
7. MACD Bullish Cross — MACD histogram > 0, volume > 1.2x avg *(Added Nov 2026)*

### Scanner Watch Mode (Added Nov 2026)

Background watchdog: `startWatching(templateId)` triggers a 2-minute scan loop. New matches (stocks not seen last cycle) fire `scanner:new_match` Socket.io event and Telegram alert with full context (RSI, volume, VWAP, Radar score, VIX, sector). UI has watch toggle + new match feed per template.

Routes: `POST /api/scanner/watch/:templateId`, `DELETE /api/scanner/watch/:templateId`, `GET /api/scanner/watching`

### Profiles

| Profile | Location | Status |
|---------|----------|--------|
| amol | `profiles/amol/` | Active, AGGRESSIVE, paper trading, 20 trades/day limit |
| shailja | `profiles/shailja/` | Active, default config |

### Auth Flow

The app uses Kite Connect OAuth. The access token is saved to `.kite_token` after login via `http://localhost:5000/auth.html`. On server startup, it attempts to reload the saved token. If expired, it redirects to auth page.

---

### Trade Journal (`/journal`, added Nov 2026)

Paper / Live / All tabs. Stat cards (total, win rate, net P&L, open positions). Equity curve (Recharts AreaChart). Strategy performance breakdown table. Filterable trades table (status, strategy, symbol, date range). CSV export. All seeded with 25 demo paper trades.

### Backtesting Engine (`/backtest`, added Nov 2026)

Bar-by-bar simulator on historical or synthetic OHLCV data. Computes RSI, SMA20/50, MACD, Bollinger Bands, VWAP per bar. Checks strategy entry conditions; executes stop-loss / take-profit. Returns 6 metrics (win rate, profit factor, max drawdown, Sharpe approx), equity curve, monthly P&L bars, and full trade log. Runs entirely on synthetic data in demo mode — no Kite API key needed.

### Change Detection — What Changed (`/` → "What Changed" card, added Nov 2026)

Categorical state-transition engine answering "what changed enough that I should care?"

- `backend/utils/market-state.js` — shared primitive: `computeMarketState(symbol, technicals, price)` → `{ rsiZone, volumeBand, trendBias, macdBias, vwapPosition }`. Used by ChangeDetectionService and future PortfolioIntelligence.
- `ChangeDetectionService` — snapshots state per symbol; compares on each detect cycle; emits ChangeEvents only on categorical transitions
- Change types: `rsi_zone`, `volume_band`, `trend_bias`, `macd_flip`, `vwap_cross`
- Significance: HIGH (RSI extreme crossings), MEDIUM (MACD flip, major trend, volume spike), LOW (VWAP cross, minor band)
- `GET /api/changes` → sorted ChangeEvent list; `POST /api/changes/snapshot` → reset baseline
- Frontend: `WhatChangedCard` in IntelligenceHome — loads on page load, New Session button, significance-colored list
- 90-second server-side cache; full demo mode support via MockService.getChanges()

### Real Historical Backtesting — Mission 5 (added Nov 2026)

Backtest engine now fully distinguishes real NSE data from synthetic demo data. Added in-sample / out-of-sample split with overfitting detection.

- `backtest.service.js` — added `splitCandles(candles, outOfSamplePct)` utility
- `backtest.controller.js` — rewritten: uses `KiteService.getAllInstruments()` + `KiteService.getHistoricalData()` in live mode; `mockService.getHistoricalOHLCV()` in demo mode; runs backtest on inSample and outOfSample windows separately
- `mock.service.js` — `getHistoricalOHLCV(symbol, days)`: deterministic LCG-seeded OHLCV candles per symbol (consistent runs, scenario-biased drift)
- Response now includes `dataSource: HISTORICAL_KITE | SYNTHETIC_DEMO | SYNTHETIC_FALLBACK`, plus `inSample` and `outOfSample` metric blocks, and combined `equity` array with `period` field
- Frontend: dynamic banner (`HISTORICAL DATA (Kite)` green vs `SYNTHETIC DATA` orange), two metric panels (In-Sample Training / Out-of-Sample Validation), split date reference line on equity curve, tabbed trade log, overfitting warning when IS−OOS win rate gap > 15pp
- USER_GUIDE section 14 added

---

### Evidence Cards — Why This Stock (`/opportunities` → expand → "Why This Stock", added Nov 2026)

Per-stock evidence layer answering "why does this stock rank highly?" without opening external tools.

- `EvidenceService` — computes 7 signal types: RSI, MACD, SMA Trend, Bollinger Bands, Volume, StochRSI, VWAP
- Generates a plain-English 1–2 sentence summary + up to 6 classified signals (positive/risk/neutral)
- Returns raw indicator values, key price levels (support, resistance, VWAP), and sector tag
- `GET /api/opportunities/:symbol/evidence` → `{ summary, signals, technicals, keyLevels, sector, dataPoints }`
- 2-minute server-side cache per symbol
- Frontend: OpportunityCard now has two tabs when expanded — "Score Breakdown" and "Why This Stock"; evidence loads on first view
- Demo mode: all 7 scenario instruments generate complete realistic evidence cards

### Opportunity Ranking Engine (`/opportunities`, added Nov 2026)

Multi-factor scoring engine. `OpportunityService` scores every instrument across five factors (Trend 25%, Momentum/RSI 20%, Volume 20%, Relative Strength vs NIFTY 20%, VIX Regime 15%). Each factor returns a numeric score and a plain-English reason string — no black-box rankings.

- `GET /api/opportunities` → ranked list (top 10) with full breakdown
- In demo mode: scores computed directly from scenario price histories (consistent with Scanner scenarios)
- In live mode: scores from scanner's `priceHistory` map; NIFTY change from Yahoo Finance
- 1-minute server-side cache; refresh button in UI
- UI: expandable cards with score ring (CircularProgress), mini factor bars, and full breakdown panel on expand
- `soon` flag removed from Opportunities nav item — route is live at `/opportunities`

---

### Demo Infrastructure (overhauled Nov 2026)

- Runtime demo toggle chip in AppBar — switches mock/live without editing `.env` or restarting
- `kite.config.js`: `runtimeDemoOverride` + `setDemoModeOverride()` — services re-check on every call via getter pattern
- MongoDB skipped in demo mode (fast-fail, no crash)
- `demo.controller.js` + `GET/POST /api/demo/mode`
- `demo-seed.service.js` — seeds MemoryStore with 25 trades + 5 strategies from `profiles/amol/trades.json`

### Browser Notifications (added Nov 2026)

`Notification API` for `scanner:new_match` socket events — permission requested on first load, fires native OS notification with RSI + volume data.

### Dashboard Daily P&L Chart (added Nov 2026)

Recharts `BarChart` above signals table showing last 14 days of journal P&L with green/red bars per day.

### Strategy / Paper Trading Integration — Mission 7 (added Nov 2026)

Completes the product loop: Opportunity → Evidence → Strategy → Paper Trade → Journal.

- `backend/controllers/paper-trade.controller.js` + `routes/paper-trade.routes.js` — `POST /api/paper-trade/quick` creates a paper trade from an opportunity, stores an `intelligence` metadata block (opportunityScore, matchedStrategy, signals, sourceFlow)
- `MockService.quickPaperTrade()` — demo-mode trade confirmation
- Frontend: OpportunityCard gains a 3rd tab **"Paper Trade"** — PaperTradePanel evaluates 5 strategy matching rules client-side from already-loaded evidence; pre-fills entry/SL/target; R:R strip; places paper trade with one click
- TradeJournal: **AI** chip on intelligence-sourced trades — tooltip shows opportunity score + matched strategy

---

### Performance Attribution — P1 (added Nov 2026)

Answers "does Algo-X intelligence actually help?" — the core validation question.

- `attribution.service.js` — computes metrics from profiles trades.json; splits intel-sourced (sourceFlow: 'opportunity') vs manual; groups intel trades into score bands (75+, 60–74, 45–59, <45); metrics: win rate, avg P&L, profit factor, avg R:R, sample-size labels
- `GET /api/attribution?profile=amol` → `{ intelTrades, manualTrades, scoreBands, dataSource }`
- Demo mode: `mockService.getAttributionData()` with synthetic data, clearly labelled SYNTHETIC_DEMO
- Frontend `/attribution` — comparison cards, score-band table, sample-size warnings, key insight
- Added to Intelligence nav section

### Immutable Entry Snapshot — P1 (added Nov 2026)

Every intelligence-sourced paper trade now stores full entry context.

- `intelligence` block expanded: `opportunityScore`, `scoreFactors`, `matchedStrategy`, `signals`, `sector`, `evidenceSnapshot` (RSI, MACD histogram, volume, smaTrend, vwapPosition), `sourceFlow`
- Trades persisted to `profiles/amol/trades.json` on creation (survives server restart)
- 15 existing demo trades retroactively seeded with intelligence metadata across all 4 score bands (scores 38–82)

---

---

## V1 Layer (Dec 2026) — newest, read this first

Plan: `.plans/V1_EXECUTION_PLAN.md`. Goal: daily stock-intelligence for 20–50 testers.

- **Nav** regrouped: Today · My Stocks (My Stocks, Portfolio, Alerts) · Discover (Research Priority, Scanner, Order Radar, Heatmap, Filter) · Advanced (collapsible) · Settings. Score is labelled "Research Priority", not a buy/sell signal.
- **My Stocks** (`/my-stocks`, `MyStocks.js`): watchlist per profile (`profiles/{name}/watchlists.json`, cap 25) via `GET/POST/DELETE /api/profiles/:name/watchlist` (`watchlist.controller.js`). Table with state, as-of close, Why? drill-down.
- **Shared daily snapshot** (`snapshot.service.js`): union of all watchlists + holdings → one Yahoo v8 daily-candle pull per symbol (live) or deterministic mock (demo) → `data/snapshots/{demo,live}/YYYY-MM-DD.json`. Entry = `state`, `prevState` (previous close), summary, signals, technicals, keyLevels, sector. Cron 8:30 and 16:30 IST Mon–Fri, once at startup if none today, on-demand `ensureSymbol()` when a symbol is added. Last good entry kept on fetch failure. 14 files retained.
- **TODAY screen** (`/`, `IntelligenceHome.js`, `GET /api/today?profile=`, `today.service.js`): market strip (NIFTY, BANK NIFTY, VIX regime, sentiment) → "N need attention" (HIGH/MEDIUM change vs previous close, with Why?) → "M unchanged" → up to 3 research candidates outside the watchlist → collapsed "More market detail" (Sectors, Top Setups, Scan Summary, global What Changed) → Advanced tools tiles. Empty watchlist shows an "Add stocks" prompt. Old snapshots lacking `prevState` auto-refresh once.
- **Demo vs live data separation**: `backend/utils/profile-paths.js` — demo reads/writes `trades.demo.json`, `holdings.demo.json`; live uses `trades.json`, `holdings.json`. Never read `profiles/*/trades.json` directly. Runtime demo toggle resets caches in `demo.controller.js`.
- **Portfolio holdings editor** (`HoldingsEditor.js`) on `/portfolio`; portfolio intelligence reads mode-aware holdings.
- **Paper portfolio** (`/api/paper`, `paper-portfolio.service.js`, `PaperPortfolio.js` in Trade Journal): virtual capital, open/edit/close/delete paper trades with live prices, cash/realised/unrealised P&L.
- **In-app help**: collapsed "How it works" panel per page (`components/Help/PageHelp.js`, text in `helpContent.js`) incl. Scanner watch and Order Radar explanations.
- **Heatmap**: live mode falls back to Yahoo sector indices; real error states; resets on demo/live switch.
- **Active profile** on the client: `client/src/services/activeProfile.js` (localStorage, default `amol`); sign-up/switching planned for Step 7.

### Known gaps / pending
- Today page and My Stocks not yet browser-verified.
- Trust audit done (Step 6): global footer, descriptive VIX regime copy.
- Telegram brief is still global, not per-profile (Step 5). No sign-up, usage events or deployment (Step 7).

## Known Limitations / Not Working

- **Backtesting uses synthetic data in demo mode** — real historical candles require a live Kite API key
- **No group features** — leaderboard, shared watchlists not implemented
- **MockService data is static** — demo mode shows 7 fixed instruments, not real NSE universe
- **ATR stop-loss active in live mode** — `calculateATR()` wired into `strategy.service.js`; falls back to fixed % in demo mode (no ticker feed)

## Fixed (Nov 2026)

- **VIX was stuck at 15.0** — NSE API blocked (403). Fixed: Kite Connect API primary source, NSE fallback. VIX now shows in AppBar as a live color-coded chip.
- **Sector mapping was empty** — SECTOR_MAP was commented out in `sector-mapping.js`. Fixed: 50+ Nifty stocks across 10 sectors restored.

- **Per-profile Telegram brief (Step 5)**: `profile-brief.service.js` builds market line -> stocks needing attention (max 5) -> unchanged count -> up to 3 research candidates -> disclaimer; only HIGH/MEDIUM changes trigger a full brief, otherwise one 'nothing material changed' line; empty watchlist sends nothing. 9:00 IST cron calls `sendAll()`. Preview: `GET /api/today/brief-preview?profile=`.

- **Access (Step 7)**: `routes/access.routes.js` - invite-code sign-up (`INVITE_CODES`), `POST /api/events` -> `profiles/{name}/usage.jsonl`; client `Access/SignIn.js`, `services/usage.js`; production builds require sign-in; Express serves `client/build`; daily profile backup cron; `Dockerfile`; `scripts/usage-summary.js`.

- **Release-audit pass (2 Dec 2026)**: per-profile secret token (`middleware/profile-auth.js`; production or `PROFILE_AUTH=true`) so a profile name is not authentication; broker-less live mode (`DEMO_MODE=false` with no Kite keys boots, Yahoo daily data only, broker engines off); `render.yaml` = validation blueprint (one disk via `PERSIST_DIR`), `deploy/render.demo.yaml` = demo; `/health` reports mode/profileAuth/snapshot; `scripts/yahoo-probe.js`; snapshot ignores the forming daily candle before 16:00 IST; Today `freshness` + 'Data delayed' banner; VWAP no longer a daily change dimension; events my_stocks_opened, attention_item_opened, return_session, attention_useful_*, would_have_noticed_*.

## DS00 design audit (15 Dec 2026)
Static frontend inventory complete; visual/runtime baseline pending. MUI retained; ECharts proposed after parity checks. No UI implementation yet. See `.plans/DS00_UI_UX_TRANSFORMATION.md` for evidence and closure gates.

## DS01–06 implementation (15 Dec 2026)
Source-level UI changes pushed on feature branch: responsive nav, light/dark themes, shared components, Today/watchlist, Discover/portfolio and advanced screens. Runtime and visual signoff pending; existing chart engines retained. No deployment or financial calculation redesign. See `.plans/DS06_VALIDATION.md`.

## Runtime and broker implementation status
DS07B–DS10 and AX01–05 source changes are pushed on `ds01-ds06-ui-transformation`. EquitySaar is a provisional display brand. New broker connection disabled by default and isolated/read-only; legacy global broker disabled. Quote policy defaults off for radar/alerts; optional owner settings. Local/CI runtime validation and public pilot gates pending. Read `.plans/QA01_RUNTIME_ACCEPTANCE.md`.

## QA02 evidence update (15 Dec 2026)
CI 49547688101 (9918030): root npm ci PASS, client npm ci PASS, backend syntax PASS, backend node:test 10/10 PASS, frontend Jest 4/4 PASS (2 suites). Strict CRA production build FAIL on ESLint warnings, not dependency resolution. QA02 follow-up 8fc24f9 removes identified unused imports/dead locals, stabilizes hook dependencies and names socket singleton; no lint rule suppression. New CI required; browser/regression acceptance pending.

## Current QA02 evidence
CI run [49548506209](https://github.com/Amonaval/zerodha-algo/actions/runs/49548506209) at `83f373fba05f92a266724d0c4f41ad381b5da021` succeeded on Node 20.20.2 / npm 10.8.2: root and client npm ci, verify:local, backend tests 10/10, frontend Jest 4/4 (2 suites), CRA optimized build compiled successfully. The earlier YAML and ESLint failures are resolved on that revision. The previous syntax scan could fail open; this closure changes it to propagate failures and explicitly sets CI=true for the build. Two isolated regression tests passed locally on Node 22.16.0 (stub npm, real node --check). Full CI on the closure commit must be checked before MU00; no browser, host, live broker, or independent full local validation performed (GitHub DNS unavailable in container).

Install logs report root 28 advisories (9 moderate, 15 high, 4 critical) and client 100 (5 low, 54 moderate, 37 high, 4 critical). Counts are not exploitability findings. Track QA02S: obtain npm audit --json and npm audit --omit=dev --json for both packages, classify shipped/runtime/build-only dependency paths, verify applicability, fix or document residual risks with evidence; no blind audit fix --force. Triage during MU00 before dependency changes; resolve or explicitly review applicable high/critical risks before public pilot. Browserslist staleness and Actions Node 20 deprecation remain maintenance items.

## Latest QA02/MU00 checkpoint
QA02 CLOSED: CI [49550301270](https://github.com/Amonaval/zerodha-algo/actions/runs/49550301270) at 575b4729aa8afca4f818ffef94ab464bc294e9f1, Node 20.20.2/npm 10.8.2, both frozen installs passed, fail-closed syntax passed, backend 12/12 (including two harness tests), frontend 4/4, strict optimized CRA build passed. No browser or host acceptance. Root 28/client 100 advisories still require QA02S.
MU00 source design contract recorded in .plans/MU00_ARCHITECTURE.md. Supabase not configured, no runtime changes. QA02S and MU01 next; no production acceptance.

QA02S evidence reviewed, no dependency versions changed; candidate generation and Node 22 runtime target prepared. MU01A foundation next; actual hosted auth remains unavailable.

MU01A: isolated verified-identity middleware and early legacy runtime guard added; no Supabase SDK, real accounts, UI login or data migration. Legacy default unchanged. Nine local mock cases passed; full CI pending.

QA02S compatible dependency update candidate verified and promoted after exact blob check; production audit totals root 19, client 6 (candidate evidence). Residual criticals open. Node22 baseline passed. Latest full branch CI pending.
