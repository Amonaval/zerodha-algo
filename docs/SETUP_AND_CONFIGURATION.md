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


## S1–S6 local founder acceptance

Keep the existing root .env, profiles/ and data/ directories. Use the canonical address http://127.0.0.1:3000 throughout. The founder UUID is the verified user's ID from Supabase Authentication > Users, not an email or a key.

- Set EQUITYSAAR_ADMIN_UUID to that UUID and restart. Sign in through the verified account, then open Admin Control Center. Open controls, change a toggle, save and restart; persisted settings live in data/admin-controls.json. Member registration and broker grants live in data/admin-access.json; back up both server-only files. Do not put them in source control. Provider rights, secrets, admin UUID and schema approval remain protected bootstrap settings.
- In authorized real mode retain DEMO_MODE=false and LOCAL_DAILY_PERSONAL_ACK=true. Today should show useful prices first; expand Data coverage and review details for methodology. Sector snapshots are timestamped observations, not guaranteed live quotes or aligned adjusted returns. A missing adjustment pair must not hide a valid valuation or volume observation.
- Enable Provider diagnostics in Admin Control Center or bootstrap MARKET_DATA_AUDIT=true before first creation of control settings. Refresh diagnostics; logs/market-data.log and its single rotated backup contain allowlisted provider operations and cache events only. Repeated requests for a successfully cached symbol in the same window must not produce another Yahoo request. Inspect timestamps and actual provider failures.
- From signed-out entry or local Settings open Sample playground. Edit each of the three profiles, switch between them, reset one and confirm other profiles and real holdings are unchanged. Samples always use synthetic data and no real broker.
- In Admin Control Center create an invitation for a unique name. In another browser enter the exact name and one-time code. Wrong name, reuse and revoked invitation must be rejected (legacy generic invite codes remain separately supported). Keep the issued browser token private; named sign-up is not a password recovery system.
- For the founder's authorized Kite app configure HOSTED_KITE_PERSONAL_ENABLED=true, HOSTED_KITE_PERSONAL_USE_ACK=true, HOSTED_KITE_OWNER_UUID (same verified UUID), HOSTED_KITE_CLIENT_ID, HOSTED_KITE_API_KEY and HOSTED_KITE_API_SECRET. Use the registered loopback callback from the broker guide. Connect and read holdings, then disconnect. No order placement. Member broker access also requires a separately approved app configuration and explicit individual grant; leave it off without actual provider approval. See BROKER_MULTI_USER.md.
- Check ordinary verified user cannot see/open the founder route, and requests with missing/wrong workspace session fail. Navigate through Today, My Stocks, Portfolio, Scanner, Sector Heatmap and Settings without internal document reloads. Sign out and re-enter; OAuth/Kite external consent redirects are intentional. Restart backend and sign in again if its local in-memory session expired.

Run npm run verify:local and npm run test:e2e --prefix client using the pinned runtime. No production deployment, Supabase schema mutation or provider test is implied by these source changes.
