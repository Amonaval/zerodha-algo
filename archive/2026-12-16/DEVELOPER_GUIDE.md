# EquitySaar — developer guide

For exact CI runs and unresolved acceptance checks, see the [implementation log](.plans/DS_IMPLEMENTATION_LOG.md).

Updated 16 Dec 2026. Read [AGENTS](AGENTS.md), [architecture](ARCHITECTURE.md), [master roadmap](.plans/MASTER_ROADMAP.md), [next mission](.product/03_NEXT_MISSION.md), [handover](.plans/HANDOVER_NEXT_SESSION.md).
## CI cadence
Founder-approved target: ordinary pushes run one pinned Linux verification pipeline (syntax, backend/client tests, lint, typecheck and production build); targeted RLS or dependency/image checks when relevant, full matrix before milestone closure. Batch related work into a single push. Workflow consolidation installed at ab78bab. Ordinary feature-branch pushes run the pinned Linux gate; relevant changes enable extended checks. Use [full-ci] in milestone commit messages or manually dispatch Verify application for full verification. No CI or deployment secrets are needed for this local candidate.

## Setup (verified baseline)
For user-facing workflows, environment reference and verification see [user guide](docs/USER_GUIDE.md), [setup](docs/SETUP_AND_CONFIGURATION.md) and [validation](docs/VALIDATION_GUIDE.md).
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
Web http://localhost:3000, health http://localhost:5000/health. npm run dev (API), npm run client (client), npm run broker:check (redacted diagnostics). Vite listens on 127.0.0.1 with strict port 3000 and proxies /api, /health and /socket.io to loopback port 5000. Express serves client/build in production. DEMO_MODE=true uses the in-memory store. DEMO_MODE_DB=true also selects that store independently.

Leave TRUSTED_PROXY_CIDRS unset on direct listeners. Behind a proxy, configure only its verified source IPs or comma-separated CIDRs and ensure it overwrites forwarding headers. Set PUBLIC_APP_ORIGIN or CLIENT_URL to the exact browser origin for a separate trusted frontend.

Only public browser inputs belong in client/.env or the build environment. VITE_API_URL, VITE_SOCKET_URL, VITE_APP_NAME and VITE_FEEDBACK_URL take precedence over REACT_APP_API_URL, REACT_APP_SOCKET_URL, REACT_APP_NAME and REACT_APP_FEEDBACK_URL respectively. Leave API and socket blank for same-origin access. API accepts /api or an HTTP(S) origin with optional /api. Use a same-origin proxy for authenticated requests. Keep all secrets server-side.

Docker entrypoint uses configured persistent disk; do not remove volumes. The production image runs Node directly: npm/npx are build-only and not available in the runtime filesystem. Run install, typecheck and other npm commands in a local checkout/build stage. CI starts an isolated offline demo image; never mount live data for verification.
## Repository map
| Location | Purpose |
|---|---|
| backend/server.js | Current legacy startup, mounts, jobs, Socket.IO; guard before service load |
| backend/routes, controllers | HTTP boundaries; authorization before data access |
| backend/services | Business logic, quote/provider adapters, paper ledger, snapshots |
| backend/config, middleware, utils | Runtime flags, legacy and isolated account-section verified identity, paths, safety |
| backend/tests | node:test regression suite |
| client/src/App.jsx, index.jsx | App shell and lazy route tree |
| client/src/components, pages | Feature screens |
| client/src/design-system | Theme, branding, components/playground |
| client/src/services | API, profile, socket, usage |
| profiles/, data/ | Existing persistent files; do not edit during migration planning |
| scripts/, .github/workflows/ | Verification, broker diagnostics, audit evidence |
| .plans/, .product/, .engineering/ | Canonical roadmap, state, decisions, evidence, handover |
See .engineering/MODULE_INDEX.md for detailed paths.
## Development conventions
Use MUI Grid size objects, TextField slotProps and sx for theme-aware layout and palette values. Keep dialog focus restoration and keyboard controls covered in client/src/design-system/interaction.test.jsx. Prefer feature-oriented modules with explicit dependencies. Keep controllers thin; domain services own calculations, repository boundary owns storage. Introduce TypeScript incrementally for new contracts, not mass conversion. Validate at server boundaries (evaluate Zod or equivalent); client validation is usability only. Use one API client, no credential forwarding to foreign origins. No sensitive payload in logs, query strings, storage caches or error responses. No new direct profile file access in hosted modules; legacy behavior remains separate. All private records derive owner from verified subject, not query/body/header fields. Use exact money/quantity/date semantics; round display only; preserve null/missing vs zero. Avoid mock values masquerading as live.
## Verification loop
```sh
npm run test:backend
npm run lint --prefix client
npm run typecheck --prefix client  # strict incremental API trust contract
npm test --prefix client
npm run test:proxy --prefix client  # requires free loopback ports 3000 and 5000
npm run verify:local
```

Candidate upgrades: generate with npm in registry-enabled runner, inspect manifest, engines, peer dependencies, lock delta, advisories and exact hashes; rerun npm ci, tests and strict build. No forced audit fixes, no fabricated lock integrity. Use official migration guides and pinned versions. If tool access is limited to GitHub connector, do not claim local install/browser/host acceptance. Record actual CI run, SHA, pass/fail counts and blocked checks.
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
Do not merge main or deploy without approval. Keep feature branch intact. Update architecture/decisions/module index, product state/backlog/next, user guide, roadmap/implementation log, and handover whenever affected. Include validation, guide, playground where applicable, feature flag/launch controls, change notes and known risks. New session after 3–4 bounded missions by founder preference, or sooner if a gate or context/security boundary warrants it. Preserve historical notes; current status and next mission win.
## Troubleshooting
- Startup: inspect health and sanitized boot logs; Mongo optional and bounded; never delete profile auth files or secrets.
- Broker unavailable: npm run broker:check and .plans/DS09_BROKER_SETUP.md; optional owner read-only connector. Do not share API keys or alter existing token files.
- Install/build: exact Node/npm, npm ci both packages, CI=true; inspect first failure; never suppress lint to make build pass.
- Hosted mode: intentionally blocked in current legacy runtime. Do not bypass guard; MU01B/MU03 must implement and test separate boundary.
- Data issue: stop writes if ownership or ledger integrity suspect; back up and reconcile offline; no destructive reset.

## Browser quality gate (TECH05A)
After frozen root/client install and production build, run `npm run test:e2e:install --prefix client` once and `npm run test:e2e --prefix client`. The Playwright web server creates fresh temporary profiles/data, binds loopback port 5189, disables outbound sockets, locks demo mode and never copies secrets. Do not point tests at an existing application. Browser CI uses the same commands. The [implementation log](.plans/DS_IMPLEMENTATION_LOG.md) owns evidence and remaining acceptance.

## Current common-identity local development (M1.1 source)

Stop old processes on 3000/5000. From repository root run `npm run dev:all` (or `npm run dev:account`, now an alias). Open http://127.0.0.1:3000/ or http://localhost:3000/ for the original dashboard. Guest/profile access requires no Supabase or broker configuration. My account in the sidebar, or the verified-account link on sign-in, opens account entry. Successful verification returns to the original Today route; signed-in /account shows identity settings, not a replacement dashboard. Until scoped adapters are verified, account data pages show explicit unavailable states. Use sign-out, then Back to guest or local profile access to return to existing local data without linking identities. See the master roadmap. If account settings are in a separate existing private file, PowerShell:

```powershell
$env:DOTENV_CONFIG_PATH = "D:/path/to/account.env"
npm run dev:all
```

The launcher imports only HOSTED_* entries from that file; the original .env is preserved. Missing optional file/config never blocks legacy startup. Existing account password sign-in works with prior closed registration configuration; for explicitly approved email registration choose HOSTED_AUTH_REGISTRATION_OPEN_ACK=true, HOSTED_AUTH_REGISTRATION_CLOSED_ACK=false, HOSTED_AUTH_EMAIL=true, with provider signup, confirmed email and OTP template/delivery configured. No user-specific env or broker is required. Optional approved application-wide broker config is documented in [broker guide](docs/BROKER_MULTI_USER.md). Existing 127.0.0.1:5000/account/broker-preview/callback is retained for approved account broker access; use the same hostname on :3000. Do not change the existing legacy callback. Local-only integration, not a public deployment or a legacy identity migration.

## MU01B isolated account preview (historical test harness)
After building the client, stop the legacy server if it occupies port 5000, then run:
```sh
APP_AUTH_MODE=supabase npm run start:account-preview
```
Open http://127.0.0.1:5000/account (not localhost). Optional HOSTED_AUTH_PORT changes the loopback port. The provider is disabled by default; this process imports no legacy routes, jobs, sockets or profile files. The ordinary start command remains legacy and rejects supabase mode. Only after separate approval: configure app-wide HOSTED_AUTH_ENABLED=true, HOSTED_AUTH_REGISTRATION_CLOSED_ACK=true (operator confirms provider registration is disabled), HOSTED_AUTH_URL (exact HTTPS Supabase project origin), HOSTED_AUTH_PUBLISHABLE_KEY (publishable key only), HOSTED_AUTH_PASSWORD=true (recommended for Phase 1), HOSTED_AUTH_GOOGLE=false and HOSTED_AUTH_EMAIL=false in the process environment. In the Supabase dashboard disable public registration and anonymous sign-in, keep email provider and confirmation enabled, create a test user with a password and manually confirm only the test account you control. No SMTP, callback or email delivery is needed for password sign-in. Optional Google and OTP remain available through their original flags; Google requires an exact callback allowlist, OTP requires an email code template. Password reset and public onboarding remain pilot gates. Never configure real credentials or contact providers in CI. No deployed use: loopback HTTP, opaque HttpOnly cookies, in-memory bounded sessions without refresh, no private feature routes, no persistence across process restart. Re-authenticate on expiry or restart. See next mission for outstanding acceptance.

### Account entry routing and password recovery (M1.1 follow-up)
Use `npm run dev:all` from the root and `http://127.0.0.1:3000/`. Normal `/account` and historical `/account.html` must resolve to the original SPA; the standalone preview is a regression harness only. Stop obsolete preview/backend processes first. Password recovery is not implemented in the canonical UI yet. Existing Supabase dashboard-generated recovery emails are not an acceptance flow. Planned exact frontend return is `http://127.0.0.1:3000/account/reset-password`; do not configure or test real recovery until the route and protocol are verified and provider configuration is approved. Never paste recovery links or tokens into logs/chat.

Recovery source: existing password flag exposes Forgot password. Exact Supabase Redirect URL allowlist entry `http://127.0.0.1:3000/account/recovery/callback` (or localhost equivalent if using that host consistently). Callback proxies to backend and returns to clean `/account/reset-password`. Open email in requesting browser within ten minutes. No actual recovery test/config changes until CI and provider approval.
