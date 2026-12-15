# MU05 — Zerodha multi-user connection

## Current scope
The old local owner-only connector remains separate (see [DS09](../.plans/DS09_BROKER_SETUP.md)). The real Supabase account workspace shows an approval-required status. No new broker configuration or cloud migration is necessary for the current increment. A synthetic connection demo on port 5191 demonstrates the separate per-login connection lifecycle, one-use callback, holdings preview and disconnect. No real broker authentication, storage, orders, data imports, fees or provider requests occur.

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

The protocol-only candidate backend/broker-preview/kite-readonly.js has a fixed Kite origin, exact login, checksum exchange, holdings and revoke methods, bounded requests, sanitized errors and injected network tests. It is **not wired** into any runtime. Server-only results must never reach browser/logs. Real holdings reconciliation must distinguish exchange, instrument identity, settled/T1/pledged/used quantities and cost; no silent overwrite or merging. A future preview/confirm import must use explicit source provenance and transactional ownership checks. Current demo preview is read-only and uses synthetic holdings, not the real adapter.

Next after approval: reviewed private vault/migration, actual callback and token lifecycle, independent A/B tests, provider sandbox or explicitly approved disposable real acceptance, manual/import fallback, then rollout only after release approval. See [roadmap](../.plans/MASTER_ROADMAP.md).
