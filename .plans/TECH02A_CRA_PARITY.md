# TECH02A — CRA to Vite migration parity inventory

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.
Date: 15 Dec 2026. Source baseline: c616aaf46868d90258600769b1e53ecc90b34139 (same application source as 424f2f7; Node promotion only). Source inventory and test design; not a browser or runtime acceptance report. Preserve financial domain logic, data files, existing local profile tokens and route capabilities. TECH02B must not start promotion before TECH01 CI is verified.

## Application and entry contracts
- CRA 5, React 18, MUI 5, React Router 6; client entry `client/src/index.js` mounts React StrictMode to #root, App lazy loads feature screens. `client/public/index.html` contains title, viewport, theme-color, description, root and noscript; migrate it to Vite root HTML with module script. No other tracked client public assets, SVG component imports, CSS imports or service worker found in source inventory. Existing scanner notification references /favicon.ico but no tracked icon exists; don't silently claim favicon parity.
- `client/src/App.js`: 16 production routes (listed below) plus development-only /design-system. Sign-in is rendered before router when no active profile; preserve direct refresh, back/forward, navigation rail/drawer, loading fallback, mode label/lock, theme persistence, sign-out, feedback link, keyboard skip link and dev-only broker diagnostics. Do not accidentally include a public production playground route or expose dev auto-profile behavior in production.
- JSX is currently in .js, not .jsx. Rename JSX-bearing components and entry files to .jsx with extensionless import resolution; keep non-JSX utilities/test files .js. Use compiler/parser or complete source inventory rather than blindly renaming every file; verify every import and lazy import resolves. Retain existing charts, React and MUI versions in this mission.
- CRA commands: root npm run client -> cd client && npm start, root npm run build -> cd client && npm run build, npm run dev:all runs API + web. Preserve these root workflows, client dev port 3000 (strict port), API 5000; Vite must not silently select another port. Existing CRA proxy in package.json is for relative requests; replace with Vite proxy /api, /health, /socket.io (ws:true). Current API and socket defaults also use explicit localhost in dev; change to same-origin proxy deliberately and test. No broad network binding by default.
- Production output must remain client/build (Dockerfile, .dockerignore, .gitignore, backend/server.js and new CI image check already refer to it). Express serves root public/ first and then client/build; public/auth.html is a retired broker notice, not a login endpoint. Keep same-origin browser API and socket in production. No deployment changes or live cloud mutation.

## Route and capability parity
| Path | Source screen / acceptance focus |
|---|---|
| / | IntelligenceHome, Today coverage/freshness, loading/error/retry, changes and morning brief |
| /my-stocks | MyStocks, add/remove and read watchlist, mode and empty handling |
| /portfolio | PortfolioIntelligence and HoldingsEditor, holdings CRUD, financial totals |
| /alerts | AlertManager, availability by mode; fixture only |
| /opportunities | OpportunityRanking, ranking/filters and missing data |
| /scanner | StockScanner, unavailable notice when brokerless |
| /radar | RadarDashboard, unavailable notice when brokerless |
| /heatmap | SectorHeatmap, chart rendering and empty data |
| /filter | StockFilter, criteria and results |
| /strategies | StrategyBuilder, legacy/demo only; never enable actual strategy execution |
| /backtest | Backtest, chart and historical inputs |
| /journal | TradeJournal/PaperPortfolio, virtual ledger CRUD/close and totals |
| /trades | TradeHistory, empty/demo/read-only views |
| /attribution | Attribution, portfolio performance/empty states |
| /dashboard | Dashboard, existing advanced feature, no orders |
| /settings | Settings, broker status, market data and other legacy settings |
| /design-system | Playground, dev only; absent in production route tree |

Also preserve sign-in access config/signup/guest when allowed, signed-out view on deep links, callback query broker=connected or error cleanup in Settings, manual broker status/holdings workflow (mocked), unknown-route behavior unless explicitly tightened. Do not remove unmounted source screens or legacy modules merely because they are not directly routed.

## Build-time public environment inventory
| Existing variable | Call sites / expected migration |
|---|---|
| REACT_APP_API_URL | api.service, SignIn, MyStocks, usage use /api base; PaperTradingDashboard, ProfileSelector, StrategyLibrary, TelegramSettings use an origin base and append /api themselves. Normalize to one API path contract; avoid double /api. |
| REACT_APP_SOCKET_URL | socket.service, default dev http://localhost:5000, production window.location.origin; default to same-origin proxy and preserve websocket transport/reconnect semantics. |
| REACT_APP_NAME | design-system/brand; EquitySaar fallback. |
| REACT_APP_FEEDBACK_URL | usage; empty hides link. Docker ARG and render.yaml build-time name must remain supported without touching hosted settings. |
| NODE_ENV | App playground, BrokerConnection diagnostics, activeProfile development default, API/socket defaults. Replace with Vite DEV/PROD semantics; production preview cannot expose dev-only behavior. |

Use explicit mapping of only approved public fields; do not expose root .env, broker secrets, token files, server config, arbitrary process.env or broad prefixes. If introducing VITE_ names, define compatibility precedence and preserve legacy build-time inputs (especially REACT_APP_FEEDBACK_URL). Verify built output with a synthetic forbidden sentinel, not real secrets. Validate URL scheme/origin and avoid embedding private credentials in build. Preserve localStorage keys for theme, rail, active profile, signedOut, profileToken, demo mode and last-session behavior until a separately approved auth migration.

## API and transport contracts
- App calls relative /health and /api/market/vix; api.service centralizes many calls, but direct Axios callers and BrokerConnection relative /api must be accounted for. Development proxy must forward methods, query, bodies and headers; API errors must not turn into SPA HTML. Backend health is separate from API. Existing Express fallback regex excludes /api/, health, socket.io but does not exclude exact /api and may return HTML for missing assets. Add explicit JSON 404 regression for /api and /api/unknown without swallowing valid routes; distinguish missing asset and UI deep link. Preserve public/auth.html notice.
- Socket singleton uses websocket transport, three reconnect attempts, 8s timeout, connect/disconnect and event names ticker:connected, ticker:disconnected, ticker:error, vix_update, scanner:new_match; do not confuse HMR websocket with app socket. Exercise proxy upgrade /socket.io and production same-origin. Hosted user isolation is still a separate gate.
- Pre-existing security issue: activeProfile Axios interceptor attaches X-Profile-Token and X-Profile whenever URL startsWith('/api') or includes('/api/'), even on foreign origins. TECH02B should centralize and restrict attachment to the trusted same-origin /api boundary (explicitly test relative /api, /api/..., valid own-origin URL, lookalike /api-evil, cross-origin absolute/protocol-relative URL, malformed URL, baseURL overrides). Do not leak credentials to feedback or broker redirects. If custom API origin compatibility is necessary, document it and use explicit trusted configuration, never substring matching. Preserve existing 401 profile_auth sign-out for trusted API only; avoid unrelated cross-origin 401 clearing profile.
- Existing production profile-auth, broker guards, owner checks and global legacy jobs are not redesigned by Vite. No actual orders, Telegram sends, provider calls or live data in tests.

## Tests, lint, lock and build
- Baseline 21 backend node:test cases (including verify-local harness), two CRA test suites / four frontend cases: formatters (missing values vs zero; signs), theme (light and dark contrast). Retain all tests; use Vitest globals or explicit imports with equivalent assertions. Existing CRA `CI=true` production build enforces ESLint warnings. Introduce standalone explicit lint with zero warnings (React hooks/JSX/accessibility and relevant existing rules), not silent suppression or removing checks. Update verify-local.sh and its harness together; preserve fail-closed syntax and strict build. Use separate lint/test/build commands; no dependency major changes beyond toolchain.
- Registry-enabled candidate only: verify supported Vite/plugin-react/Vitest/lint versions, engines and peer ranges; generate actual package manifest/lock from npm, inspect exact delta, use engine-strict frozen installs on 26/24, audit full/prod, build strict, preserve CRA baseline until candidate succeeds. Vite official guide https://vite.dev/guide/ ; latest stable exact version must be registry verified, not inferred from a branch. Never fabricate integrity hashes or force audit fix.
- Docker build check on primary pinned Node, no publish. Keep backend and client lock inputs reproducible. Add dev/production static and API smoke tests; actual host and backup/restore remain separately pending.

## Browser fixture and acceptance matrix
No browser or live application checkout available in current local environment (GitHub DNS unavailable; connector and CI available). No screenshots claimed. Use a clean ephemeral fixture profile (not a real profile), mocked market responses and deterministic sample timestamps; abort unhandled network traffic and fail tests on accidental broker/Telegram/order requests. For production-browser fixture pre-seed fake activeProfile/profileToken only within test context; sign-out/sign-in cases use empty storage. For actual server smoke use an isolated worktree/data mount and demo mode, all external broker/strategy/order/Telegram flags false, no existing .env/profiles/data. Verify no writes to existing user data.
| Case | Required checks |
|---|---|
| Shell | Desktop 1440, tablet 768, mobile 390; light/dark; accessible navigation and focus, no unexpected console errors |
| All routes | Direct URLs, refresh, back/forward, lazy loading; production playground absent; dev playground available |
| Today | /today and /morning-brief fixtures; current/delayed/unknown/no coverage, no false quiet; retry and error states |
| Watchlist | /profiles/:fixture/watchlist GET/POST/DELETE; add/remove, rejected invalid symbol, no lost data |
| Portfolio | /portfolio/intelligence and /portfolio/holdings GET/POST/DELETE; deterministic known holdings/valuation and missing prices |
| Paper ledger | /paper/portfolio, /paper/trades and close/edit/delete; compare known fixture totals; no actual execution |
| Mode/auth | /health, /api/demo/mode, /api/access/config, profile_auth 401, signed out/production no dev fallback |
| Broker | /api/broker/status disabled/expired/connected fixture; no real connect; callback query cleanup |
| Transport | /health JSON, /api and /api/unknown JSON 404, missing static asset 404, UI deep link HTML; websocket proxy; no credential leak |
| Build | No CRA runtime build dependency; all original test intent, explicit lint, strict build, frozen lock, Docker artifact, audit delta |

Fixture/screenshot baseline is not yet executed; require evidence in TECH02B/TECH05A. Report exact CI SHA, test counts, unresolved issues and rollback (revert coherent mission commit before any subsequent work, no data edits). 
