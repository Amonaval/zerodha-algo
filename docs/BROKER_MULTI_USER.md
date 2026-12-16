# Zerodha — optional, conditional
One optional read-only connector for eligible identities. Legacy connector, canonical account consent preview and synthetic guest flow exist; real guest/multi-user entitlement, durable binding and reconciliation open.

Inspect backend/broker-preview/personal.js and hosted-auth/local-section.js. Current consent preview requires HOSTED_KITE_CONSENT_ENABLED=true, HOSTED_KITE_MULTI_USER_APPROVAL_ACK=true, HOSTED_KITE_APP_KEY/SECRET, workspace and nonproduction mode. Only enable with actual approval. Personal-owner preview is historical, not ordinary onboarding. App-wide server secrets only. Current preview callback http://127.0.0.1:5000/account/broker-preview/callback; verify actual route/origin before registering. No real calls without approval; no tokens in exports/logs/browser, automatic import or orders.
[Historical diagnostic runbook](../archive/2026-12-16/docs/BROKER_MULTI_USER.md) · [Validation](VALIDATION.md).
