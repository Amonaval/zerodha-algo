# Setup — conditional
Active branch ds01-ds06-ui-transformation, Node 26.15.0 primary (24.24.0 compatibility), npm 11.21.3. Preserve existing .env/data; copy .env.example only if absent. Use disposable fixtures.

```sh
npm ci
npm ci --prefix client
npm run dev:all
```
Canonical dev http://127.0.0.1:3000; backend http://127.0.0.1:5000/health. Launcher sets APP_AUTH_MODE=legacy, PORT=5000, EQUITYSAAR_LOCAL_ACCOUNT_SECTION=true. DEMO_MODE=true sample; false existing daily feed where authorized. No MongoDB/broker required for basic daily research. Consistent host for cookies/callbacks.

## Verified local development
Inspect .env.example, backend/hosted-auth/provider.js, backend/workspace/config.js. Approved test project: HOSTED_AUTH_ENABLED, HOSTED_AUTH_URL, HOSTED_AUTH_PUBLISHABLE_KEY, HOSTED_AUTH_PASSWORD, explicit correct registration acknowledgement OPEN or CLOSED; HOSTED_WORKSPACE_ENABLED and HOSTED_WORKSPACE_SCHEMA_READY_ACK only after schema review. Other methods off unless approved/configured. Restart backend after env changes. Canonical launcher stays legacy auth mode; start:account-preview is an isolated test harness, not product destination. [Schema rollout](../database/schema/M2_ROLLOUT.md). [Optional broker](BROKER_MULTI_USER.md). The canonical launcher requires a profile token for legacy private data. A new browser starts at the access screen. Existing names require their original browser token or a designated owner claim.

## Daily observations

For authorized personal Yahoo research on the local `npm run dev:all` loopback application, set `DEMO_MODE=false` and `LOCAL_DAILY_PERSONAL_ACK=true` in the root `.env`, then restart. This acknowledgement is local-only and does not grant public distribution rights. All four identity modes use the same cache; explicit symbol research sends only bounded instrument identifiers to the local backend, never holdings quantities, costs or credentials. Without the acknowledgement, personal Yahoo observations remain unavailable through the common route unless an approved shared source exists.

Stock and index acquisitions persist under `data/daily-acquisitions/` and use weekday 08:30 / 16:30 IST windows. A cold symbol may use the current window on demand; failures consume the window, budget deferrals do not, and restarting or refreshing cannot force additional requests. Keep this directory across restarts. The limit is per single backend instance, with a provisional weekday calendar. The local scheduled projection is separate from `published.json` and never returned by the public route.
Demo uses deterministic candles. For a local real EOD file, `HOSTED_EOD_FILE` and `HOSTED_EOD_APPROVED_ACK=true` enable the isolated preview. The canonical projection additionally requires `HOSTED_EOD_SHARED_ACK=true` and real mode. Separately, `SHARED_DAILY_APPROVED_ACK=true` permits publishing the fixed daily symbol set from scheduled refreshes. Leave both sharing flags unset without explicit distribution rights. The shared route is readable without a session. Never supply private or restricted observations. Corporate-action close pairs require confirmed adjustments. Optional `adjustedHistory` contains up to 61 consecutive trading dates with decimal-string closes aligned to the current pair and requires `adjustmentsVerified=true`.

Real stock comparisons require current event coverage through the close or confirmed adjustments. The optional file timestamp `observedAt` is UTC in YYYY-MM-DDTHH:mm:ssZ format. The weekday 16:00 IST publication cutoff is provisional. Test calendars can override individual dates with an IST cutoff or null for closure.

Leave `SHARED_DAILY_BUDGET_ACK` unset pending provider budget approval. With sharing approved, setting it to `true` allows scheduled retries of deferred public symbols after 61 seconds, bounded by the number of windows for the public list. Stock candles use 60 requests/minute and indices 20/minute per process. Validate combined limits and rights before activation.

```sh
node scripts/benchmark-observations.js
node scripts/benchmark-observations.js --500
npm run verify:local
npm run test:e2e:install --prefix client
npm run test:e2e --prefix client
```
[Prior detailed setup/diagnostics](../archive/2026-12-16/docs/SETUP_AND_CONFIGURATION.md) historical; check source before use. No real provider/cloud tests without approval.
