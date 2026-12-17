# Zerodha — optional, conditional
One optional read-only connector for eligible identities. Legacy connector, canonical account consent preview and synthetic guest flow exist; real guest/multi-user entitlement, durable binding and reconciliation open.

Inspect backend/broker-preview/personal.js and hosted-auth/local-section.js. Current consent preview requires HOSTED_KITE_CONSENT_ENABLED=true, HOSTED_KITE_MULTI_USER_APPROVAL_ACK=true, HOSTED_KITE_APP_KEY/SECRET, workspace and nonproduction mode. Only enable with actual approval. Personal-owner preview is historical, not ordinary onboarding. App-wide server secrets only. Current preview callback http://127.0.0.1:5000/account/broker-preview/callback; verify actual route/origin before registering. No real calls without approval; no tokens in exports/logs/browser, automatic import or orders.
[Historical diagnostic runbook](../archive/2026-12-16/docs/BROKER_MULTI_USER.md) · [Validation](VALIDATION.md).

Canonical local Settings also accepts the personal-only connector: HOSTED_KITE_PERSONAL_ENABLED=true, HOSTED_KITE_PERSONAL_USE_ACK=true, HOSTED_KITE_OWNER_UUID (verified account UUID), HOSTED_KITE_CLIENT_ID (your Kite user ID), HOSTED_KITE_API_KEY/SECRET. Use 127.0.0.1:3000 and the registered 127.0.0.1:5000/account/broker-preview/callback. No multi-user acknowledgement is needed for your own approved app. Connection is read-only; do not enable legacy global order routes to obtain holdings.


## Session lifecycle

Restarting Express requires reconnecting sessions established through the app. It no longer reads or writes legacy `.kite_token` or `data/broker-sessions` files. Treat any old copies as sensitive. Named-profile connections still require `BROKER_SESSION_KEY` for in-memory encryption. The operator's optional environment configuration is separate.

Review holdings in Settings for each tab. Empty reports cannot replace a reviewed report. Confirm removals explicitly after checking missing instruments. Disconnect requests upstream revocation. Signing out of a named profile attempts to clear its server session locally. If the server is unreachable, use Kite to revoke access.

## Explicit local member authorization

The founder's verified UUID controls the local access registry. Enable Invited member broker access only after approval. For named profiles the existing profile broker configuration must be complete, ENABLE_MULTI_PROFILE_BROKER=true and PROFILE_KITE_MULTI_USER_APPROVAL_ACK=true; grant the registered name and its own Kite user ID. For verified accounts use the approved hosted consent app (HOSTED_KITE_CONSENT_ENABLED and HOSTED_KITE_MULTI_USER_APPROVAL_ACK, app key/secret) and grant the verified UUID and its own Kite ID. Personal founder binding is separate. Each connection checks the intended broker ID; revocation blocks subsequent reads. Local session disposal is not upstream token revocation: disconnect or revoke in Kite when appropriate. No global trading permission or shared founder token is granted.
