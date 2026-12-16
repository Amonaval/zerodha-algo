# Security and reliability engineering

Implemented boundary: legacy profile headers and profile_auth sign-out are restricted to trusted API requests. Only explicitly mapped public build inputs may enter the SPA. Foreign origins must use a same-origin proxy. API 404s and missing assets are not SPA navigation. See [implementation evidence](../.plans/DS_IMPLEMENTATION_LOG.md).

Updated 15 Dec 2026. Policy/target controls; implementation status in [roadmap](../.plans/MASTER_ROADMAP.md).
Express trusts the direct peer unless TRUSTED_PROXY_CIDRS explicitly identifies proxy addresses. API and Socket.IO browser requests check the public host or configured frontend origin. Direct clients can omit Origin, so this cannot authorize private data. JSON and form bodies default to 100 KiB and socket packets to 100,000 bytes. Each socket can subscribe to 3,000 distinct positive instrument IDs. Legacy broadcasts still require subject isolation before hosting.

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
Development-branch dependency CI retains npm audit reports and CycloneDX lock SBOMs and rejects production high/critical findings. The image security workflow builds an unpublished local image and scans it with checksum-pinned Trivy. The multi-stage image excludes npm/npx and client build dependencies from its runtime filesystem; it retains vulnerability/SBOM evidence and fails on high/critical findings pending review. No secret-bearing scan output is published. A profile-only backup fixture verifies restored file bytes and financial totals; this is not full disaster recovery. Weekly dependency review, urgent high/critical assessment target within 24–48h (not promise), pin supported versions and lockfiles, avoid force upgrades; scheduled audit/Dependabot and CI action pinning with minimal permissions, no write-enabled untrusted PR. Distinguish development, build, shipped browser, backend/container runtime exposure; inspect SBOM and static bundle. Critical production findings block release until remediated or proven non-applicable with evidence; high requires fix or explicit documented exception with owner and expiry. No automatic deploy or merge. Dependency audit counts not exploitability proof.
### Dependency maintenance proposal (no settings change)
Review existing audit/SBOM/image workflow results weekly, and prioritize newly reported high/critical exposure immediately. Proposed Dependabot configuration: weekly npm checks for root and /client, grouped compatible patch/minor updates within each ecosystem, separate major updates; weekly GitHub Actions checks, limited open PRs, no auto-merge or deployment. Enable only after repository-owner approval and confirm the intended target branch; do not silently direct updates to main during the unmerged migration. Every proposed update requires frozen installs, existing verification and security gates, and relevant financial/browser parity. Track remaining moderate risks with dependency path, applicability and review date. This is a policy proposal, not an enabled bot or schedule.

## Reliability and observability
Define measured baseline before tuning: p50/p95 API and screen loads, provider calls/minute, retries, cache hits, snapshot freshness/coverage, job failures/lease expiry, socket connections and memory, cold/warm startup. No PII or financial payload in shared telemetry. Bounded timeouts, payload and pagination limits, provider quotas, backpressure, retry jitter; no user-specific query in shared cache. Health endpoints minimal; readiness separately validates required dependencies in hosted mode. Backup encryption, access logs, retention, recovery rehearsal. SLOs established from pilot evidence not guessed.
## Release evidence
Unit/integration, clean builds, lint/typecheck, browser, accessibility, dependency and image scan, two-user RLS/API/socket, migration replay/rollback, restore, licensing and provider approval, user onboarding acceptance. No public release from a green build alone. Track exact SHA and artifact, pending gates and owner. Current residual QA02S findings remain open in [triage](../.plans/QA02S_DEPENDENCY_TRIAGE.md).
