# Module index — current entry points

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.

Latest modules: .plans/MASTER_ROADMAP.md canonical; .plans/MULTI_USER_TRANSFORMATION.md target; .plans/QA02_BUILD_RECOVERY.md closed; MU00_ARCHITECTURE.md is the new design contract; .product/03_NEXT_MISSION.md points to TECH01–05 then MU01B. Existing profile-broker.service.js, broker.routes.js and BrokerConnection.js provide opt-in read-only connection + reason-coded setup states; scripts/broker-check.js preflight; activeProfile.js legacy identity; market-policy.js/quote-coordinator.js; today-coverage.js; serial-queue.js; scripts/verify-local.sh and .github/workflows/verify.yml. public/auth.html retired; old auth global disabled. Docker entrypoint fails closed with missing configured disk. No MU schema/auth adapters yet. Historical module descriptions below may be stale; inspect current code before editing.

---
## Historical reference (prior sections; current summary above and master roadmap take precedence)

# Module Index — Every File and What It Does

## Backend

### Entry & Config

| File | Role |
|------|------|
| `backend/server.js` | Express app setup, service initialization, Socket.io, route registration, graceful shutdown |
| `backend/config/kite.config.js` | KiteConnect client setup, demo mode detection |
| `backend/config/db.config.js` | MongoDB connection via Mongoose |
| `backend/config/trading.config.js` | Market hours, risk limits, VIX thresholds, order defaults |
| `backend/config/default-strategies.js` | 10 pre-built strategies with metadata (win rate, risk level, conditions) |
| `backend/config/scan-templates.js` | 5 built-in scanner templates with condition arrays |
| `backend/config/sector-mapping.js` | Maps stock symbols to sectors for heatmap |

### Controllers (thin HTTP layer)

| File | Routes It Handles |
|------|------------------|
| `backend/controllers/auth.controller.js` | Login URL, OAuth callback, token validation, logout |
| `backend/controllers/market.controller.js` | Instruments list, quote fetch, watchlist CRUD |
| `backend/controllers/order.controller.js` | Place order, cancel, order history, positions |
| `backend/controllers/strategy.controller.js` | Create/list/toggle/delete strategy, signals |
| `backend/controllers/profile.controller.js` | Profile CRUD, strategy adoption, stats export, Telegram test |
| `backend/controllers/radar.controller.js` | Current radar data, update config, set symbols |
| `backend/controllers/scanner.controller.js` | Run scan by template, run custom scan, get templates |
| `backend/controllers/heatmap.controller.js` | Current heatmap state |
| `backend/controllers/alert.controller.js` | Create/list/delete alerts, trigger test |
| `backend/controllers/demo.controller.js` | GET/POST `/api/demo/mode` — runtime demo toggle |
| `backend/controllers/backtest.controller.js` | POST `/api/backtest/run` — run backtest; GET `/api/backtest/strategies` — list strategies |
| `backend/controllers/opportunities.controller.js` | GET `/api/opportunities` — ranked opportunity list; GET `/api/opportunities/:symbol/evidence` — per-stock evidence card |
| `backend/controllers/changes.controller.js` | GET `/api/changes` — ChangeEvent list; POST `/api/changes/snapshot` — reset baseline |
| `backend/controllers/watchlist.controller.js` | GET/POST/DELETE `/api/profiles/:name/watchlist` — per-profile watchlist (cap 25), triggers `snapshotService.ensureSymbol()` |
| `backend/controllers/portfolio.controller.js` | `/api/portfolio` — portfolio intelligence + holdings editing |
| `backend/controllers/paper-trade.controller.js` | `POST /api/paper-trade/quick` — paper trade from an opportunity with intelligence snapshot |
| `backend/controllers/paper-portfolio.controller.js` | `/api/paper` — virtual-money paper portfolio (open/edit/close/delete/summary) |
| `backend/controllers/attribution.controller.js` | `/api/attribution` — intel vs manual performance, score bands, outcomes |
| `backend/controllers/morning-brief.controller.js` | `GET /api/morning-brief` |

### Services (business logic)

| File | Responsibilities |
|------|-----------------|
| `backend/services/kite.service.js` | Wraps Kite Connect SDK; login, getQuote, getInstruments, placeOrder, getPositions, getTicker; switches to mock in demo mode |
| `backend/services/mock.service.js` | Simulated instruments, quotes, order book depth for demo mode |
| `backend/services/ticker.service.js` | Manages Kite WebSocket ticker; subscription management per socket client; broadcasts ticks via Socket.io |
| `backend/services/indicators.service.js` | All technical indicator calculations (RSI, SMA, EMA, VWAP, MACD, StochRSI, BB, ATR, OBV, Buyer/Seller ratio) |
| `backend/services/strategy.service.js` | Loads active strategies from DB; evaluates conditions on each tick; generates signals; calls OrderService |
| `backend/services/order.service.js` | Routes orders to PaperTradingService or KiteService based on profile; saves to MongoDB; sends Telegram |
| `backend/services/paper-trading.service.js` | Simulates trade execution on virtual capital; calculates slippage (0.05%) + brokerage (₹20/trade); tracks open/closed positions |
| `backend/services/profile.service.js` | Reads/writes JSON profile files in `profiles/`; validates config; provides stats |
| `backend/services/vix.service.js` | Fetches India VIX from NSE every 5 min; exposes `getCurrentVIX()` and `getVIXAdjustments()` |
| `backend/services/telegram.service.js` | Sends messages via Telegram Bot API; methods for trade executed, stop-loss, target, daily summary, test |
| `backend/services/radar.service.js` | Polls Kite quotes every 2s; calculates order book imbalance; filters by 30% threshold; emits via Socket.io |
| `backend/services/scanner.service.js` | Maintains price history per symbol; evaluates scan template conditions; returns matching stocks |
| `backend/services/heatmap.service.js` | Groups stocks by sector; calculates sector-level % change; emits heatmap data |
| `backend/services/alert.service.js` | Stores alert definitions; evaluates conditions on each tick; triggers notifications; tracks trigger history |
| `backend/services/auth.service.js` | Exchanges Kite request_token for access_token; saves/loads token from `.kite_token` file; validates token |
| `backend/services/memory-store.service.js` | In-memory ring buffer for price/volume/indicator history per symbol; used by strategy and scanner services |
| `backend/services/backtest.service.js` | Bar-by-bar backtest simulator: `generateOHLCV()`, `runBacktest()`, `computeMetrics()` |
| `backend/services/demo-seed.service.js` | Seeds MemoryStore with 25 trades + 5 strategies from `profiles/amol/trades.json` on demo startup |
| `backend/services/opportunity.service.js` | Scores instruments across 5 factors (Trend 25%, Momentum 20%, Volume 20%, Rel. Strength 20%, VIX 15%); returns ranked list with per-factor reasons |
| `backend/services/evidence.service.js` | Builds per-stock evidence card: 7 signal types (RSI, MACD, SMA, Bollinger, Volume, StochRSI, VWAP), plain-English summary, raw indicator values, key levels, sector |
| `backend/services/change-detection.service.js` | Snapshots categorical market state per symbol; detects state transitions (rsi_zone, macd_flip, trend_bias, volume_band, vwap_cross); returns sorted ChangeEvents by significance |
| `backend/services/snapshot.service.js` | Shared daily snapshot of union of all watchlists+holdings: Yahoo daily candles (live) / mock (demo) → `data/snapshots/{demo,live}/`; entries hold `state` + `prevState`; `refresh()`, `getLatest()`, `ensureSymbol()` |
| `backend/services/today.service.js` | Builds `GET /api/today`: diffs `state` vs `prevState` per watchlist stock (HIGH/MEDIUM = needs attention), market context from MorningBrief, up to 3 research candidates from OpportunityService |
| `backend/services/profile-brief.service.js` | Per-profile Telegram morning brief: builds from today data, materiality gate, sendAll() for cron (V1 Step 5) |
| `backend/services/free-market-data.service.js` | Yahoo Finance v8 chart client: market data, sector indices, `getDailyCandles(symbol)` |
| `backend/services/morning-brief.service.js` | Assembles daily brief (Yahoo market data + scanner opportunities) |
| `backend/services/portfolio-intelligence.service.js` | Holding health, sector concentration, correlations (mode-aware holdings) |
| `backend/services/paper-portfolio.service.js` | Virtual-money paper portfolio over the mode-aware trades file |
| `backend/services/attribution.service.js` | Intel-vs-manual attribution, score bands, outcome analysis |

### Models (MongoDB Schemas)

| File | Schema |
|------|--------|
| `backend/models/Stock.model.js` | Instrument: exchange, symbol, name, lot size |
| `backend/models/Strategy.model.js` | Strategy: name, conditions, stop-loss, take-profit, quantity, active flag |
| `backend/models/Trade.model.js` | Trade: symbol, type, quantity, price, strategy, profile, outcome, P&L |
| `backend/models/Watchlist.model.js` | Watchlist: name, symbols array |

### Routes

| File | Mounts At |
|------|----------|
| `backend/routes/auth.routes.js` | `/api/auth` |
| `backend/routes/market.routes.js` | `/api/market` |
| `backend/routes/order.routes.js` | `/api/orders` |
| `backend/routes/strategy.routes.js` | `/api/strategies` |
| `backend/routes/profile.routes.js` | `/api/profiles` |
| `backend/routes/radar.routes.js` | `/api/radar` |
| `backend/routes/scanner.routes.js` | `/api/scanner` |
| `backend/routes/heatmap.routes.js` | `/api/heatmap` |
| `backend/routes/alert.routes.js` | `/api/alerts` |
| `backend/routes/demo.routes.js` | `/api/demo` |
| `backend/routes/backtest.routes.js` | `/api/backtest` |
| `backend/routes/opportunities.routes.js` | `/api/opportunities` |
| `backend/routes/changes.routes.js` | `/api/changes` |
| `backend/routes/today.routes.js` | `/api/today` |
| `backend/routes/portfolio.routes.js` | `/api/portfolio` |
| `backend/routes/paper-trade.routes.js` | `/api/paper-trade` |
| `backend/routes/paper-portfolio.routes.js` | `/api/paper` |
| `backend/routes/attribution.routes.js` | `/api/attribution` |
| `backend/routes/morning-brief.routes.js` | `/api/morning-brief` |

### Utils

| File | Purpose |
|------|---------|
| `backend/utils/logger.js` | Winston logger; writes to `logs/combined.log` and `logs/error.log` |
| `backend/utils/market-state.js` | Shared intelligence primitive: `computeMarketState(symbol, technicals, price)` → categorical state (rsiZone, volumeBand, trendBias, macdBias, vwapPosition). Used by ChangeDetectionService and future PortfolioIntelligence. |
| `backend/utils/profile-paths.js` | Mode-aware profile files: demo → `*.demo.json`, live → `*.json` (`tradesFile`, `holdingsFile`). Never read `profiles/*/trades.json` directly |
| `backend/utils/vix-band.js` | VIX → LOW/NORMAL/HIGH/EXTREME band for entry snapshots |
| `backend/utils/helpers.js` | `average(arr)` and other math helpers used by indicators |

## Frontend (`client/src/`)

| File | Purpose |
|------|---------|
| `App.js` | Router, MUI theme (dark), sidebar nav, ticker connection status indicator |
| `index.js` | React root render |
| `services/api.service.js` | Axios instance pointing at `http://localhost:5000`; all REST calls |
| `services/socket.service.js` | Socket.io client; `connect()`, `on(event, cb)`, `emit(event, data)`, `disconnect()` |
| `components/Dashboard/Dashboard.js` | Main trading view: watchlist, live prices, indicators, signals |
| `components/StockFilter/StockFilter.js` | Filter stocks by RSI, volume, buyer ratio; subscribe to filtered list |
| `components/StrategyBuilder/StrategyBuilder.js` | Create strategies, view active, see recent signals |
| `components/TradeHistory/TradeHistory.js` | Trade table, P&L summary, filter by date/strategy |
| `components/RadarDashboard/RadarDashboard.js` | Real-time order imbalance table, sorted by score |
| `components/StockScanner/StockScanner.js` | Select template, run scan, view matching stocks |
| `components/Heatmap/SectorHeatmap.js` | Sector grid colored by % change (green/red) |
| `components/AlertManager/AlertManager.js` | Create/list/delete price and indicator alerts |
| `components/Settings/Settings.js` | Tabbed settings hub |
| `components/ProfileSelector/ProfileSelector.js` | Dropdown to switch active profile, shows stats |
| `components/PaperTradingDashboard/PaperTradingDashboard.js` | Virtual portfolio: capital, positions, completed trades, P&L |
| `components/StrategyLibrary/StrategyLibrary.js` | Browse 10 pre-built strategies, one-click adopt to profile |
| `components/TelegramSettings/TelegramSettings.js` | Configure bot token, chat ID, notification preferences, test |
| `components/TradeJournal/TradeJournal.js` | Paper/Live/All tabs; stat cards; equity curve; strategy table; filterable trade log; CSV export |
| `components/Backtest/Backtest.js` | Backtest config (strategy, symbol, days, capital); equity curve; monthly P&L bars; 6 metric cards; trade log accordion |
| `components/Opportunities/OpportunityRanking.js` | Ranked opportunity cards with score ring, mini factor bars, expandable 5-factor breakdown panel |
| `components/IntelligenceHome/IntelligenceHome.js` | **Today** (`/`): market strip, needs-attention, unchanged, research candidates, collapsed "More market detail" (legacy brief/setups/scan/what-changed cards), advanced tiles |
| `components/MyStocks/MyStocks.js` | `/my-stocks`: watchlist add/remove, state table, Why? drill-down |
| `components/Portfolio/PortfolioIntelligence.js` | `/portfolio`: holding health, sectors, correlations |
| `components/Portfolio/HoldingsEditor.js` | Add/edit/remove holdings (mode-aware) |
| `components/TradeJournal/PaperPortfolio.js` | Virtual-money panel + edit/sell/delete in Journal |
| `components/Help/PageHelp.js`, `components/Help/helpContent.js` | Collapsed "How it works" panel per page; content in helpContent |
| `pages/Attribution.js`, `pages/OutcomeAnalysis.js` | `/attribution` intel-vs-manual and score-to-outcome analysis |
| `services/activeProfile.js` | Active profile in localStorage (default `amol`) |

## Profile Data (`profiles/`)

Each profile has these files:

| File | Contents |
|------|---------|
| `config.json` | Capital, risk level, paper trading flag, Telegram config, trading hours, limits |
| `strategies.json` | Adopted strategies array (from library or custom) |
| `trades.json` / `trades.demo.json` | Trade records (live / demo — use `profile-paths.js`) |
| `holdings.json` / `holdings.demo.json` | Portfolio holdings (live / demo) |
| `watchlists.json` | Saved watchlists |
| `journal.json` | Trade notes/journal entries |

## Data (`data/`)

| Path | Contents |
|------|---------|
| `data/snapshots/{demo,live}/YYYY-MM-DD.json` | Shared daily watchlist snapshot (last 14 kept) |

## Root Files

| File | Purpose |
|------|---------|
| `package.json` | Root scripts: `dev`, `client`, `dev:all`, `install:all`, `create-profile` |
| `create-profile.js` | CLI tool: interactive prompts to create a new profile JSON |
| `.env` | Environment variables (never commit) |
| `.env.example` | Template showing required env vars |
| `.kite_token` | Saved Kite access token (auto-managed, never commit) |
| `public/auth.html` | Kite OAuth login page served by Express |

| `backend/routes/access.routes.js` | Invite-code sign-up/sign-in and `POST /api/events` usage log (V1 Step 7) |
| `scripts/usage-summary.js` | CLI: per-profile retention (D1/D7), watchlist size, event counts from `usage.jsonl` |
| `client/src/components/Access/SignIn.js` | Name + invite code sign-in screen (production first screen) |
| `client/src/services/usage.js` | `track(event)` helper + `FEEDBACK_URL` |
| `Dockerfile`, `.dockerignore` | Single-host image: Express + built client; entrypoint links profiles/ + data/ into `PERSIST_DIR`; `profiles/` excluded from the image |
| `scripts/docker-entrypoint.sh` | Container start: symlinks `/app/profiles` and `/app/data` into the single persistent disk (`PERSIST_DIR`), warns if not a mount |
| `backend/middleware/profile-auth.js` | Per-profile secret token enforcement (production / `PROFILE_AUTH=true`); `issueToken`, `verify`; closes owner-only endpoints |
| `scripts/yahoo-probe.js` | Run on the deployed host: Yahoo success rate / latency / errors for N symbols |
| `render.yaml` | Render Blueprint: VALIDATION environment (live, invite-only, one disk) |
| `deploy/render.demo.yaml` | Render Blueprint: DEMO environment (sample data, guests) |

## Design system plan (DS00)
`.plans/DS00_UI_UX_TRANSFORMATION.md` records the source inventory and proposed `client/src/design-system/` modules. These modules do not exist yet; App.js remains the current theme owner.

## Implemented design-system modules (DS01–05)
`client/src/design-system/theme.js` — MUI theme and palette tokens; `formatters.js` — nullable INR and percentage formatting; `components.js` — shared UI primitives; `charts.js` — Recharts theme palette; `Playground.js` — dev-only `/design-system` route with sample data. `App.js` owns persisted theme, responsive drawer and mode notice. `/health` adds operatingMode. Runtime verification pending.

## Runtime, broker and coverage modules
`backend/services/quote-coordinator.js` serial quote budget/cache; `market-policy.js` owner-managed cadence; `profile-broker.service.js` encrypted isolated read-only sessions; `backend/routes/broker.routes.js` state-bound callback; `backend/middleware/owner-auth.js` owner authorization; `backend/utils/today-coverage.js` per-stock conservative comparison; `serial-queue.js` scoped serialization. `client/src/components/Settings/MarketDataSettings.js` and `BrokerConnection.js` expose controls; `design-system/brand.js` configurable display brand. `nodemon.json` source-only watch; `scripts/verify-local.sh` and CI verification. Runtime acceptance pending.

## QA02 verification harness
`scripts/verify-local.sh` now propagates node --check failures and explicitly forces strict CRA build. `backend/tests/verify-local.test.js` tests failure propagation and CI environment using isolated fixtures and stub npm. No new runtime dependencies. See QA02_BUILD_RECOVERY.md for evidence and outstanding QA02S.

## MU00 / QA02S
.plans/MU00_ARCHITECTURE.md — source-reviewed ownership, route/storage and migration contract; .github/workflows/dependency-audit.yml — branch-only full and production-only lockfile audit evidence; .plans/QA02S_DEPENDENCY_TRIAGE.md — triage instructions. No auth runtime modules added.

.github/workflows/dependency-candidate.yml — generates review-only in-range dependency updates, records machine-readable delta and verifies candidate, never writes remote branch. QA02S triage records actual frozen dependency paths. CI/Docker use Node 22 target.

## MU01A
backend/config/app-auth-mode.js — fail-closed legacy runtime guard; backend/middleware/verified-identity.js — dependency-injected verified account boundary (not mounted); backend/tests/verified-identity.test.js — mock provider and guard regression tests. .plans/MU01_AUTH_FOUNDATION.md — design/verification and next steps.

## TECH00 documentation
ARCHITECTURE.md — current/target architecture and Mermaid diagrams; DEVELOPER_GUIDE.md — setup, code conventions and verification; .plans/TECH_MODERNIZATION.md — upgrade sequence and decision criteria; docs/SECURITY_AND_RELIABILITY.md — threat matrix and release gates. No runtime modules added. See .product/03_NEXT_MISSION.md.
