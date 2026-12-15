# Security and reliability engineering

Implemented boundary: legacy profile headers and profile_auth sign-out are restricted to trusted API requests. Foreign origins must use a same-origin proxy. API 404s and missing assets are not SPA navigation. See [implementation evidence](../.plans/DS_IMPLEMENTATION_LOG.md).

Updated 15 Dec 2026. Policy/target controls; implementation status in [roadmap](../.plans/MASTER_ROADMAP.md). Verified baseline 7576375: GitHub Actions [49554165652](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165652), Node 22.23.5/npm 10.9.9, both npm ci, syntax, backend 21/21, frontend 4/4 (2 suites), strict CRA build passed. [Audit 49554165775](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165775): root full 21 (4 critical,10 high), prod 19 (3 critical,9 high); client full 97 (4 critical,36 high), prod 6 (0 critical,3 high). No browser, app-startup, host, live broker or hosted isolation acceptance (see TECH01 for container artifact evidence).
## Threat and control matrix
| Threat | Required control | Acceptance |
|---|---|---|
| Cross-account API access | Verified UUID, default deny, request-scoped RLS, no legacy fallback | A/B read/write/delete/export/tamper matrix |
| Token leak / callback replay | Own-origin bearer, no-store, redaction, bounded one-use intent, encrypted vault | expiry, replay, wrong subject/project, signout and failure tests |
| Shared cache/socket leak | subject+mode private key, clear/cancel on switch, authenticated rooms | concurrent A/B and late-response tests |
| Admin escalation | protected membership, least privilege, audited actions | user metadata spoof/non-admin denied |
| Supply chain | maintained runtime, locked reviewed dependencies, audit, SBOM/container scanning | no unresolved applicable critical production; high fix or explicit time-limited risk review |
| Global orders/sends | no live order routes in hosted mode, explicit job gates | no real orders or messages during tests |
| Data loss and duplicates | transaction, idempotency, provenance, encrypted backup and restore | count/hash/financial reconciliation, crash/retry |
| Stale/missing intelligence | source/as-of/mode/coverage, bounded retries, quotas | no false quiet, provider outage fixtures |
| Unauthorized provider distribution | verified provider terms and entitlements | explicit approval before pilot |
## Quality gates
Weekly dependency review, urgent high/critical assessment target within 24–48h (not promise), pin supported versions and lockfiles, avoid force upgrades; scheduled audit/Dependabot and CI action pinning with minimal permissions, no write-enabled untrusted PR. Distinguish development, build, shipped browser, backend/container runtime exposure; inspect SBOM and static bundle. Critical production findings block release until remediated or proven non-applicable with evidence; high requires fix or explicit documented exception with owner and expiry. No automatic deploy or merge. Dependency audit counts not exploitability proof.
## Reliability and observability
Define measured baseline before tuning: p50/p95 API and screen loads, provider calls/minute, retries, cache hits, snapshot freshness/coverage, job failures/lease expiry, socket connections and memory, cold/warm startup. No PII or financial payload in shared telemetry. Bounded timeouts, payload and pagination limits, provider quotas, backpressure, retry jitter; no user-specific query in shared cache. Health endpoints minimal; readiness separately validates required dependencies in hosted mode. Backup encryption, access logs, retention, recovery rehearsal. SLOs established from pilot evidence not guessed.
## Release evidence
Unit/integration, clean builds, lint/typecheck, browser, accessibility, dependency and image scan, two-user RLS/API/socket, migration replay/rollback, restore, licensing and provider approval, user onboarding acceptance. No public release from a green build alone. Track exact SHA and artifact, pending gates and owner. Current residual QA02S findings remain open in [triage](../.plans/QA02S_DEPENDENCY_TRIAGE.md).
