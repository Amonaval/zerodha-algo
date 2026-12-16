# Setup — conditional
Active branch ds01-ds06-ui-transformation, Node 26.15.0 primary (24.24.0 compatibility), npm 11.21.3. Preserve existing .env/data; copy .env.example only if absent. Use disposable fixtures.

```sh
npm ci
npm ci --prefix client
npm run dev:all
```
Canonical dev http://127.0.0.1:3000; backend http://127.0.0.1:5000/health. Launcher sets APP_AUTH_MODE=legacy, PORT=5000, EQUITYSAAR_LOCAL_ACCOUNT_SECTION=true. DEMO_MODE=true sample; false existing daily feed where authorized. No MongoDB/broker required for basic daily research. Consistent host for cookies/callbacks.

## Verified local development
Inspect .env.example, backend/hosted-auth/provider.js, backend/workspace/config.js. Approved test project: HOSTED_AUTH_ENABLED, HOSTED_AUTH_URL, HOSTED_AUTH_PUBLISHABLE_KEY, HOSTED_AUTH_PASSWORD, explicit correct registration acknowledgement OPEN or CLOSED; HOSTED_WORKSPACE_ENABLED and HOSTED_WORKSPACE_SCHEMA_READY_ACK only after schema review. Other methods off unless approved/configured. Restart backend after env changes. Canonical launcher stays legacy auth mode; start:account-preview is an isolated test harness, not product destination. [Schema rollout](../database/schema/M2_ROLLOUT.md). [Optional broker](BROKER_MULTI_USER.md). HOSTED_EOD_FILE + HOSTED_EOD_APPROVED_ACK is existing local preview only, not target common feed.

```sh
npm run verify:local
npm run test:e2e:install --prefix client
npm run test:e2e --prefix client
```
[Prior detailed setup/diagnostics](../archive/2026-12-16/docs/SETUP_AND_CONFIGURATION.md) historical; check source before use. No real provider/cloud tests without approval.
