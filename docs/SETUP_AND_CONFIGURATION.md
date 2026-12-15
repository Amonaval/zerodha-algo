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
Use only the approved existing local owner connector, not the retired global auth page. See [broker setup](../.plans/DS09_BROKER_SETUP.md) for exact configuration and callback registration. Run npm run broker:check for redacted diagnostics. Never enable multi-profile broker or global trading without approval. No broker is needed for manual watchlist or portfolio development.

## Production is not authorized
HTTPS, durable sessions, verified user-owned storage, RLS, independent isolation, backup/restore, provider approvals, account recovery, registration controls and data licensing are release gates. The development preview must not be exposed via tunnels or reverse proxies.

## Synthetic workspace demo
No Supabase or database configuration needed. After frozen installs and `npm run build --prefix client`, run `node scripts/workspace-browser-fixture.cjs` and open http://127.0.0.1:5191/account. Use alice@example.invalid or bob@example.invalid with the synthetic password fixture-password. This is a loopback-only in-memory test fixture: never enter real credentials or financial data; restart clears all records. The actual Supabase account preview on port 5000 remains auth-only until its storage and isolation gates are approved. No additional env flags or database setup for the synthetic fixture. The separate real entry now has opt-in source wiring: HOSTED_WORKSPACE_ENABLED and HOSTED_WORKSPACE_SCHEMA_READY_ACK both default false. Do not set either to true until the schema is generated/applied in an approved development environment and actual Supabase RLS/Data API acceptance passes. No real schema has been applied; the candidate SQL is not a migration.
