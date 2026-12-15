# MU05 — Zerodha multi-user connection

## Current scope
The old local owner-only connector remains separate (see [DS09](../.plans/DS09_BROKER_SETUP.md)). The real Supabase account workspace defaults to approval-required status. A private single-owner personal-use test is now separately opt-in; it does not authorize multi-user access. No new broker configuration or cloud migration is necessary for the current increment. A synthetic connection demo on port 5191 demonstrates the separate per-login connection lifecycle, one-use callback, holdings preview and disconnect. No real broker authentication, storage, orders, data imports, fees or provider requests occur.

## Try the synthetic flow
From the root, after the frozen installs, run:
```sh
npm run build --prefix client
node scripts/workspace-browser-fixture.cjs
```
Open http://127.0.0.1:5191/account. Use alice@example.invalid or bob@example.invalid and fixture-password. Select Connect demo broker, then Preview demo holdings. Check that nothing was copied to the manual portfolio. Disconnect or sign out; the connection ends. Sign in as the other account to check isolation. The fixture clears all data on restart. Do not enter actual broker credentials or personal data.

## Provider approval (blocking real multi-user activation)
Kite personal API applications are not assumed to authorize other users or public data distribution. Obtain written approval for the intended portfolio-only multi-user product, shared application key, supported user consent, exact registered HTTPS callback, access scopes, data retention/redistribution, revocation, fees, and allowed onboarding. No claim that personal/free access is sufficient. Contact kiteconnect@zerodha.com or the official developer support channel. See [Kite terms](https://kite.trade/terms/), [login and token exchange](https://kite.trade/docs/connect/v3/user/), [holdings API](https://kite.trade/docs/connect/v3/portfolio/), [multi-user discussion](https://kite.trade/forum/discussion/13135/request-for-multi-user-api-access). Regulatory/privacy review remains a release requirement. Do not use a user's broker password, PIN, OTP or personal API secret in EquitySaar.

## Target design and remaining gates
One approved application key/secret in server-only secret storage, never one env record per user. Verify the app user before creating a short-lived one-use callback intent bound to UUID and app session. Atomically consume after callback validation; exchange request token server-side. Bind approved broker account to verified UUID, prevent accidental account reuse/rebinding, encrypt access token with owner/provider/key-version AAD in a private server-only vault (not exposed Data API); define key rotation and audited revoke/recovery. Kite documents normal token expiry at 06:00 IST the next day or earlier invalidation; no automatic password/OTP login. Use explicit reconnect and revoke. Local synthetic sessions are intentionally not durable or real credentials. Production must handle session revocation, replay, concurrent connect/disconnect, storage failure, expired callbacks and log/URL redaction. No public order routes or shared private holdings.

The protocol-only candidate backend/broker-preview/kite-readonly.js has a fixed Kite origin, exact login, checksum exchange, holdings and revoke methods, bounded requests, sanitized errors and injected network tests. It is wired only through explicit private personal-use configuration; the multi-user runtime is still disabled. Server-only results must never reach browser/logs. Real holdings reconciliation must distinguish exchange, instrument identity, settled/T1/pledged/used quantities and cost; no silent overwrite or merging. A future preview/confirm import must use explicit source provenance and transactional ownership checks. Current demo preview is read-only and uses synthetic holdings, not the real adapter.

Next after approval: reviewed private vault/migration, actual callback and token lifecycle, independent A/B tests, provider sandbox or explicitly approved disposable real acceptance, manual/import fallback, then rollout only after release approval. See [roadmap](../.plans/MASTER_ROADMAP.md).

## Private single-owner local acceptance
Zerodha Personal API permits personal holdings access; see [official plan FAQ](https://support.zerodha.com/category/trading-and-markets/general-kite/kite-api/articles/what-are-the-charges-for-kite-apis) and [terms](https://www.kite.trade/terms/). This is a local private test, not the multi-user app. Use a Personal application registered to your own Zerodha client ID; if your existing app is used by the legacy connector, changing its redirect may interrupt that flow. Prefer a separate personal app if permitted; otherwise record the old callback and restore it after testing. Do not run both connectors with the same app simultaneously.

In the [Kite developer console](https://developers.kite.trade/), register the exact redirect `http://127.0.0.1:5000/account/broker-preview/callback` (use the actual HOSTED_AUTH_PORT if different). If the provider rejects HTTP loopback, stop; do not expose the preview via a tunnel. In Supabase Authentication > Users copy the UUID of your own verified account (not its email). Add to your existing private app env file, not the legacy .env:
```dotenv
HOSTED_KITE_PERSONAL_ENABLED=true
HOSTED_KITE_PERSONAL_USE_ACK=true
HOSTED_KITE_OWNER_UUID=YOUR_SUPABASE_USER_UUID
HOSTED_KITE_CLIENT_ID=YOUR_ZERODHA_CLIENT_ID
HOSTED_KITE_API_KEY=YOUR_PERSONAL_APP_KEY
HOSTED_KITE_API_SECRET=YOUR_PERSONAL_APP_SECRET
```
The accepted workspace flags must already be true. Start only the account preview as in [setup](SETUP_AND_CONFIGURATION.md); login to your bound app user, Connect Zerodha, authorize on official Kite, return to the workspace, Preview Zerodha holdings, compare quantity/T1/cost with Kite, then Disconnect Zerodha before app signout. Check a second Supabase user cannot connect or see broker holdings. No automatic import, no order routes, no database migration. Token is memory-only and bound to the app login; expiry, signout, restart discard it locally, not guaranteed upstream revocation. Explicit Disconnect attempts upstream revoke; if uncertain, revoke via official Kite. Use new login if expired. Disable HOSTED_KITE_PERSONAL_ENABLED to turn off this path. Do not share credentials, screenshots of real holdings or tokens. No production or shared use; multi-user approval/vault still outstanding.

### Connection status troubleshooting
Stop the old backend, pull the current development branch, rebuild the client, start the account preview with the private account env file, then hard refresh. Startup prints only Personal Zerodha preview: enabled (bound owner only) or disabled, never credentials. Broker status is returned with the authenticated workspace read; it does not call Kite. If status says disabled, check HOSTED_KITE_PERSONAL_ENABLED and env-file path; OS environment overrides env-file values. If owner not enabled, compare the signed-in Supabase User UID with HOSTED_KITE_OWNER_UUID locally. If status missing, backend and UI builds are out of sync. If another login active, disconnect that session or restart (local token is dropped, upstream revocation is not guaranteed). Check connection again refreshes the workspace. The standalone authenticated GET /api/account/workspace/broker/status remains available for diagnostics; report only HTTP status and redacted error code, not cookies, request headers or tokens. No callback or API key is exercised until Connect Zerodha.

### Callback reached the app but did not complete
Kite may include the optional exact type=login parameter alongside action=login, status=success, request_token and the echoed state. Accept only that known optional parameter; state and owner/session binding still required. Start a new connection within five minutes, in the same browser and exact loopback origin. Callback failures now return only an allowlisted reason (intent_expired, state_mismatch, parameters_invalid, owner_mismatch, exchange_rejected, exchange_unavailable, account_not_enabled or failed) to /account. Report the reason or UI message only, not the callback query or credentials. Exchange rejection requires local key/secret checks; owner mismatch requires the actual Kite client ID. No retry of a used request token.
