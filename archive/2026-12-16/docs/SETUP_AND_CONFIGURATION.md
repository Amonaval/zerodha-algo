# Setup and configuration reference

## Before starting
Install Node 26.15.0 or 24.24.0 and npm 11.21.3. From the repo root use `npm ci` and `npm ci --prefix client`. Preserve `.env`, profiles, data, any persistent mounts and keys. Never paste actual credentials into documentation, issues or chat. A separate disposable checkout with synthetic data is safest for manual write tests.

## Legacy workspace
Create .env from .env.example only if missing. For sample data choose APP_AUTH_MODE=legacy and DEMO_MODE=true; daily research uses DEMO_MODE=false. DEMO_MODE_DB=true selects the memory store independently. LOCK_DEMO_MODE prevents changing the mode; useful in isolated tests. No Mongo or broker needed for basic daily research. Use npm run dev:all (UI :3000, API :5000) or npm run build && npm start (built UI :5000). Restart the backend after env changes, rebuild if public browser variables change.

## Phase 1 account preview
1. Open Supabase Dashboard and select a separate development project. Authentication: enable email provider and email confirmation; disable public sign-up and anonymous login.
2. Authentication > Users > Add user > Create user: use an email you control, a strong password and Auto Confirm User. Do not send an invitation. If a previous unconfirmed test identity already exists, inspect it and confirm/reset via approved admin procedure rather than deleting valuable accounts.
3. Copy the project URL (exact https://PROJECT.supabase.co, no trailing slash) and publishable key (sb_publishable_...). Never use the secret key or database password.
4. Build: npm run build --prefix client. Stop any server occupying port 5000. Start the isolated process using the environment commands below, replacing placeholders locally.

PowerShell:
```powershell
$env:APP_AUTH_MODE="supabase"
$env:HOSTED_AUTH_ENABLED="true"
$env:HOSTED_AUTH_REGISTRATION_CLOSED_ACK="true"
$env:HOSTED_AUTH_URL="https://PROJECT.supabase.co"
$env:HOSTED_AUTH_PUBLISHABLE_KEY="sb_publishable_REPLACE"
$env:HOSTED_AUTH_PASSWORD="true"
$env:HOSTED_AUTH_EMAIL="false"
$env:HOSTED_AUTH_GOOGLE="false"
npm run start:account-preview
```

macOS/Linux:
```sh
export APP_AUTH_MODE=supabase
export HOSTED_AUTH_ENABLED=true
export HOSTED_AUTH_REGISTRATION_CLOSED_ACK=true
export HOSTED_AUTH_URL=https://PROJECT.supabase.co
export HOSTED_AUTH_PUBLISHABLE_KEY=sb_publishable_REPLACE
export HOSTED_AUTH_PASSWORD=true
export HOSTED_AUTH_EMAIL=false
export HOSTED_AUTH_GOOGLE=false
npm run start:account-preview
```

Alternatively, create an untracked private environment file outside the repository (not the existing legacy .env), containing the same KEY=value pairs, then `node --env-file=/absolute/path/to/account.env backend/hosted-auth-server.js`. The preview does not automatically load .env. OS environment takes precedence over Node env-file values; use a clean terminal if switching modes.

5. Open http://127.0.0.1:5000/account (not localhost). GET /api/account/config should return configured:true, password:true, email:false, google:false, storageReady:false. Sign in with the confirmed account. No email is sent, no SMTP, OAuth callbacks, Google project, Docker or local PostgreSQL required.
6. To restore legacy: Ctrl+C, use a fresh terminal or explicitly set APP_AUTH_MODE=legacy, then npm run dev:all. Do not overwrite existing profiles.

No public hosted server, database setup or data migration is part of this preview. Google and OTP flags are available but deferred: Google needs provider config and exact http://127.0.0.1:5000/account/callback allowlist (Google redirects to Supabase /auth/v1/callback); OTP needs an appropriate email template and working delivery. Password recovery/public sign-up are pre-pilot gates.

## Environment variables

The canonical starter is [.env.example](../.env.example). These are app-level settings, not per-user credentials.

| Variable(s) | Default/example and role |
|---|---|
| APP_AUTH_MODE | legacy; supabase only for separate account entry, ordinary server rejects it |
| PORT, NODE_ENV | 5000, development; legacy server |
| DEMO_MODE, DEMO_MODE_DB, LOCK_DEMO_MODE | false, true, false in starter; explicit sample mode, memory database, mode lock |
| MONGODB_URI | blank; only if approved legacy DB-backed features require Mongo |
| INVITE_CODES, GUEST_ACCESS, OWNER_PROFILE, OWNER_INVITE_CODE, PROFILE_AUTH | legacy access; keep invites/owner code private; guest toggle; not a hosted identity system |
| PERSIST_DIR, REQUIRE_PERSISTENCE | blank/false in local starter; use validated mounted disk for approved persistent host |
| ENABLE_LEGACY_BROKER, KITE_API_KEY, KITE_API_SECRET, KITE_ACCESS_TOKEN | legacy global broker; keep disabled and credentials unset |
| ENABLE_STRATEGY_ENGINE, ENABLE_AUTO_TRADING | false; no real orders or automation during research |
| ENABLE_BROKER_HEATMAP, ENABLE_BROKER_VIX, ENABLE_BRIEF_SCAN, ENABLE_TELEGRAM_BRIEF | false; optional inherited workloads and external sends |
| ENABLE_PROFILE_BROKER, ENABLE_MULTI_PROFILE_BROKER | false; only approved owner read-only connector; multi-profile remains gated |
| PROFILE_KITE_API_KEY, PROFILE_KITE_API_SECRET, BROKER_SESSION_KEY | blank; server-only broker app and encryption key, never browser or Git |
| PUBLIC_APP_ORIGIN, CLIENT_URL, TRUSTED_PROXY_CIDRS | exact browser origin; trust only reviewed reverse proxy sources |
| LOG_LEVEL, WS_RECONNECT_INTERVAL, MAX_RECONNECT_ATTEMPTS | info, 5000, 3 in starter; legacy diagnostics/reconnect |
| HOSTED_AUTH_ENABLED, HOSTED_AUTH_REGISTRATION_CLOSED_ACK | false; both must explicitly be true and registration actually disabled |
| HOSTED_AUTH_URL, HOSTED_AUTH_PUBLISHABLE_KEY | blank; trusted project origin and publishable key only |
| HOSTED_AUTH_PASSWORD, HOSTED_AUTH_EMAIL, HOSTED_AUTH_GOOGLE | false by default; enable password only for Phase 1 |
| HOSTED_AUTH_PORT | 5000; exact loopback listener, use a different free port if needed |
| VITE_API_URL, VITE_SOCKET_URL | blank for same-origin; public build variables only |
| VITE_APP_NAME, VITE_FEEDBACK_URL | optional public branding/feedback; no tokens |
| REACT_APP_API_URL, REACT_APP_SOCKET_URL, REACT_APP_NAME, REACT_APP_FEEDBACK_URL | legacy equivalents; VITE names take precedence |

Do not use wildcard env exposure. See client/build-env.mjs for the exact allowlist.

## Optional Zerodha
For the separate account workspace see [multi-user broker guide](BROKER_MULTI_USER.md). The actual broker remains disabled pending approval; the synthetic fixture has a demo.
Use only the approved existing local owner connector, not the retired global auth page. See [broker setup](../.plans/DS09_BROKER_SETUP.md) for exact configuration and callback registration. Run npm run broker:check for redacted diagnostics. Never enable multi-profile broker or global trading without approval. No broker is needed for manual watchlist or portfolio development.

## Production is not authorized
HTTPS, durable sessions, verified user-owned storage, RLS, independent isolation, backup/restore, provider approvals, account recovery, registration controls and data licensing are release gates. The development preview must not be exposed via tunnels or reverse proxies.

## Synthetic workspace demo
No Supabase or database configuration needed. After frozen installs and `npm run build --prefix client`, run `node scripts/workspace-browser-fixture.cjs` and open http://127.0.0.1:5191/account. Use alice@example.invalid or bob@example.invalid with the synthetic password fixture-password. This is a loopback-only in-memory test fixture: never enter real credentials or financial data; restart clears all records. The actual Supabase account preview on port 5000 remains auth-only until its storage and isolation gates are approved. No additional env flags or database setup for the synthetic fixture. For actual persistence follow the next section. The separate real entry now has opt-in source wiring: HOSTED_WORKSPACE_ENABLED and HOSTED_WORKSPACE_SCHEMA_READY_ACK both default false. Do not set either to true until the schema is generated/applied in an approved development environment and actual Supabase RLS/Data API acceptance passes. The development bootstrap was applied and accepted by the operator; the candidate SQL is not a registered migration. Do not reapply it to the accepted project.

## Persistent development workspace
**Only for a separate, explicitly approved development Supabase project.** No valuable data, no public signup, no production project. Keep HOSTED_WORKSPACE_ENABLED and HOSTED_WORKSPACE_SCHEMA_READY_ACK false until the checks below pass.

1. Verify the real password login using the Phase 1 instructions. Create two additional empty, confirmed disposable users you control, not the in-memory Alice/Bob credentials. No email invitation, SMTP or Google required.
2. Confirm the project reference and Data API is enabled with public schema exposed. Open SQL Editor; inspect whether either es_holdings or es_watchlist already exists. If either exists, stop and reconcile schema before running any SQL. Never drop or overwrite tables.
3. On a fresh approved dev project only, paste the entire version-controlled [bootstrap candidate](../database/schema/mu02_workspace.sql) into SQL Editor and run once. It creates two tables, constraints, grants and RLS atomically. This is a development bootstrap, not a CLI-registered migration. Do not paste the PostgreSQL role fixture into Supabase. Before shared/pilot deployment generate and reconcile a versioned Supabase CLI migration; do not push a duplicate create-table migration against an already bootstrapped project.
4. Run the read-only [schema inspection](../database/schema/verify_workspace.sql) in SQL Editor. Expect two tables with row_security=true, force_row_security=true, authenticated_crud=true, anon_any_crud=false, service_role_any_crud=false; two owner policies with USING and WITH CHECK. Review Security Advisor. Stop on discrepancies; do not disable RLS.
5. Run the real two-account acceptance command. Use a separate private file outside the repository, containing the following placeholders replaced locally. Use temporary test credentials only; never add these variables to the normal application .env.

```dotenv
HOSTED_AUTH_URL=https://PROJECT.supabase.co
HOSTED_AUTH_PUBLISHABLE_KEY=sb_publishable_REPLACE
HOSTED_AUTH_REGISTRATION_CLOSED_ACK=true
ES_ACCEPTANCE_DEV_PROJECT=PROJECT
ES_ACCEPTANCE_DISPOSABLE_ACCOUNTS_ACK=true
ES_ACCEPTANCE_A_EMAIL=YOUR_TEST_EMAIL_A
ES_ACCEPTANCE_A_PASSWORD=YOUR_TEST_PASSWORD_A
ES_ACCEPTANCE_B_EMAIL=YOUR_TEST_EMAIL_B
ES_ACCEPTANCE_B_PASSWORD=YOUR_TEST_PASSWORD_B
```

Run in a fresh terminal (OS environment overrides env-file values):
```sh
node --env-file=/absolute/path/to/private-acceptance.env scripts/workspace-supabase-acceptance.cjs --run-disposable-dev-fixture
```

The command checks real auth, empty accounts, grants/RLS, CRUD, revision conflicts, re-login and fixture restore. It writes only randomly named synthetic symbols and attempts precise cleanup on success or failure. It never prints credentials or raw rows. Exit 0 and PASS are required. If cleanup fails, review only these disposable accounts in Dashboard and keep workspace disabled. Remove the temporary acceptance env file afterwards; never commit it.
6. Only after the checks pass, restart the account preview using the Phase 1 variables plus these two flags:

PowerShell:
```powershell
$env:HOSTED_WORKSPACE_ENABLED="true"
$env:HOSTED_WORKSPACE_SCHEMA_READY_ACK="true"
npm run start:account-preview
```

macOS/Linux:
```sh
export HOSTED_WORKSPACE_ENABLED=true
export HOSTED_WORKSPACE_SCHEMA_READY_ACK=true
npm run start:account-preview
```

7. Open http://127.0.0.1:5000/account with disposable users. Add a holding, track it, sign out and switch users, restart backend and sign in again. Confirm persistence and separation. Do not import existing financial data until migration/restore gates are complete. Disable both flags to return to auth-only (does not delete database records). No hosted production use.

### Repeatable startup and troubleshooting (Windows)
Keep the permanent app config outside the repo, separate from the temporary acceptance file. In an already accepted development project, the application file contains:
```dotenv
APP_AUTH_MODE=supabase
HOSTED_AUTH_ENABLED=true
HOSTED_AUTH_REGISTRATION_CLOSED_ACK=true
HOSTED_AUTH_URL=https://PROJECT.supabase.co
HOSTED_AUTH_PUBLISHABLE_KEY=sb_publishable_REPLACE
HOSTED_AUTH_PASSWORD=true
HOSTED_AUTH_EMAIL=false
HOSTED_AUTH_GOOGLE=false
HOSTED_WORKSPACE_ENABLED=true
HOSTED_WORKSPACE_SCHEMA_READY_ACK=true
```
After updating the checked-out development branch, stop the running preview, build with `npm run build --prefix client`, and start with `node --env-file="D:/path/to/account.env" backend/hosted-auth-server.js`. Use your actual private file path. Open http://127.0.0.1:5000/account and Ctrl+F5 after rebuilding. No repeated SQL bootstrap or acceptance credentials are needed for routine startup.

If acceptance reports invalid configuration: exact HTTPS project origin (no slash), publishable key, project reference only (not full URL), both acknowledgements true, different valid confirmed emails/passwords; quote passwords containing # or spaces. Use fresh terminal because OS variables override the env file. If stage empty_disposable_accounts fails: confirm the two tables exist, Data API public schema exposed, authenticated CRUD and RLS policies match inspection SQL, anon grant absent and both disposable accounts have no holdings/watchlist records. Do not delete real data. Use fresh disposable accounts, not existing portfolios. The user has already verified the initial real development acceptance; repeat only for relevant schema/auth changes with empty disposable accounts.

CSV file: select a UTF-8 .csv of at most 48 KB and 100 rows with headers symbol,quantity,avgPrice. Loaded filename appears, then Preview import and Confirm import; duplicates block the batch. If file loading fails, use inline error or paste text. See [validation](VALIDATION_GUIDE.md). Preserve data; no destructive reset or repeated create-table SQL.

If backend/config/app-auth-mode.js rejects supabase mode, you started legacy npm start/dev:all. Stop it and use the isolated account preview env-file command above; never remove the guard. For optional personal Zerodha acceptance see [broker guide](BROKER_MULTI_USER.md#private-single-owner-local-acceptance).
