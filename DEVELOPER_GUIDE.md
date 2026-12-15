# EquitySaar — developer guide

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.
Updated 15 Dec 2026. Read [AGENTS](AGENTS.md), [architecture](ARCHITECTURE.md), [master roadmap](.plans/MASTER_ROADMAP.md), [next mission](.product/03_NEXT_MISSION.md), [handover](.plans/HANDOVER_NEXT_SESSION.md). Current code still CRA and Express 4; Node26 verified; Vite/Express5 planned.
## Setup (verified baseline)
```sh
git clone https://github.com/Amonaval/zerodha-algo.git
cd zerodha-algo
git switch ds01-ds06-ui-transformation
git status --short
git rev-parse HEAD
node --version
npm --version
npm ci
npm ci --prefix client
npm run verify:local
npm run dev:all
```
Use `nvm use` (26.15.0) or Node 24.24.0; npm 11.21.3 verified on both candidates. Configure .env from .env.example only if absent; preserve existing local secrets/data. Daily brokerless mode is supported, sample mode explicit DEMO_MODE=true; no MongoDB required for file-backed profiles. Keep APP_AUTH_MODE=legacy, ENABLE_LEGACY_BROKER=false, ENABLE_AUTO_TRADING=false, ENABLE_STRATEGY_ENGINE=false, ENABLE_TELEGRAM_BRIEF=false unless separately authorized test design. Never connect real accounts or send alerts in tests.
Web http://localhost:3000, health http://localhost:5000/health. npm run dev (API), npm run client (client), npm run broker:check (redacted diagnostics). Current build is client/build; Vite target output must preserve server/Docker compatibility or change all references atomically. Docker entrypoint uses configured persistent disk; do not remove volumes.
## Repository map
| Location | Purpose |
|---|---|
| backend/server.js | Current legacy startup, mounts, jobs, Socket.IO; guard before service load |
| backend/routes, controllers | HTTP boundaries; authorization before data access |
| backend/services | Business logic, quote/provider adapters, paper ledger, snapshots |
| backend/config, middleware, utils | Runtime flags, legacy and unmounted verified identity, paths, safety |
| backend/tests | node:test regression suite |
| client/src/App.js, index.js | App shell and lazy route tree |
| client/src/components, pages | Feature screens |
| client/src/design-system | Theme, branding, components/playground |
| client/src/services | API, profile, socket, usage |
| profiles/, data/ | Existing persistent files; do not edit during migration planning |
| scripts/, .github/workflows/ | Verification, broker diagnostics, audit evidence |
| .plans/, .product/, .engineering/ | Canonical roadmap, state, decisions, evidence, handover |
See .engineering/MODULE_INDEX.md for detailed paths.
## Development conventions
Prefer feature-oriented modules with explicit dependencies. Keep controllers thin; domain services own calculations, repository boundary owns storage. Introduce TypeScript incrementally for new contracts, not mass conversion. Validate at server boundaries (evaluate Zod or equivalent); client validation is usability only. Use one API client, no credential forwarding to foreign origins. No sensitive payload in logs, query strings, storage caches or error responses. No new direct profile file access in hosted modules; legacy behavior remains separate. All private records derive owner from verified subject, not query/body/header fields. Use exact money/quantity/date semantics; round display only; preserve null/missing vs zero. Avoid mock values masquerading as live.
## Verification loop
```sh
npm run test:backend
CI=true npm test --prefix client -- --watchAll=false
npm run verify:local
```
Current last known gate: Verified baseline 7576375: GitHub Actions [49554165652](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165652), Node 22.23.5/npm 10.9.9, both npm ci, syntax, backend 21/21, frontend 4/4 (2 suites), strict CRA build passed. [Audit 49554165775](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165775): root full 21 (4 critical,10 high), prod 19 (3 critical,9 high); client full 97 (4 critical,36 high), prod 6 (0 critical,3 high). No browser, app-startup, host, live broker or hosted isolation acceptance (see TECH01 for container artifact evidence).
Candidate upgrades: generate with npm in registry-enabled runner, inspect manifest, engines, peer dependencies, lock delta, advisories and exact hashes; rerun npm ci, tests and strict build. No forced audit fixes, no fabricated lock integrity. Use official migration guides and pinned versions. If tool access is limited to GitHub connector, do not claim local install/browser/host acceptance. Record actual CI run, SHA, pass/fail counts and blocked checks. Target adds standalone lint/typecheck, Vitest and Playwright; commands to be documented when implemented.
## Browser acceptance checklist (target)
Use isolated fixture and no outbound broker/Telegram. Start app, test no console errors/network leaks; routes and direct refresh, responsive 390/768/1440 and both themes, keyboard focus and accessible names. Today coverage, watchlist add/remove, holdings CRUD, virtual ledger create/edit/close/delete and totals, charts, demo/live switching, unavailable broker, retry/offline; signed-out and A/B account isolation after MU01–03. Test build artifact served by Express, API 404 JSON not SPA, socket path, and persistent disk restart/restore. Never call real order endpoints.
## Mission workflow
```mermaid
flowchart LR
  A[Read handover and actual HEAD] --> B[One bounded mission]
  B --> C[Implementation and regression tests]
  C --> D[CI / browser / security gates as applicable]
  D --> E{Pass with evidence}
  E -->|No| B
  E -->|Yes| F[Sync living docs and coherent commit]
  F --> G[Verify remote HEAD and update next mission]
```
Do not merge main or deploy without approval. Keep feature branch intact. Update architecture/decisions/module index, product state/backlog/next, user guide, roadmap/implementation log, and handover whenever affected. Include validation, guide, playground where applicable, feature flag/launch controls, change notes and known risks. New session usually after 3–5 coherent missions or sooner for context/security boundaries. Preserve historical notes; current status and next mission win.
## Troubleshooting
- Startup: inspect health and sanitized boot logs; Mongo optional and bounded; never delete profile auth files or secrets.
- Broker unavailable: npm run broker:check and .plans/DS09_BROKER_SETUP.md; optional owner read-only connector. Do not share API keys or alter existing token files.
- Install/build: exact Node/npm, npm ci both packages, CI=true; inspect first failure; never suppress lint to make build pass.
- Hosted mode: intentionally blocked in current legacy runtime. Do not bypass guard; MU01B/MU03 must implement and test separate boundary.
- Data issue: stop writes if ownership or ledger integrity suspect; back up and reconcile offline; no destructive reset.
