# EquitySaar — current handover (15 Dec 2026)

TECH01 candidate checkpoint (15 Dec 2026): primary Node 26.15.0 and fallback Node 24.24.0 are pinned in `.github/workflows/runtime-compatibility.yml`; separate fail-fast=false CI jobs report bundled npm, lock engine/platform constraints, run engine-strict frozen installs and the existing verification gate, and check manifests/locks unchanged. Current Node22 CI/Docker and local setup remain authoritative until candidate runs pass and promotion is recorded. No runtime or dependency promotion yet; container/browser/host checks remain pending. Next mission stays TECH01. Official security releases: https://nodejs.org/en/blog/release/v26.15.0/ and https://nodejs.org/en/blog/release/v24.24.0/.
Repository Amonaval/zerodha-algo, branch ds01-ds06-ui-transformation. Main baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e; resolve actual remote HEAD, not this historical baseline.
## Read order
1. AGENTS.md / CLAUDE.md
2. .product/03_NEXT_MISSION.md and .plans/MASTER_ROADMAP.md
3. ARCHITECTURE.md, DEVELOPER_GUIDE.md, .plans/TECH_MODERNIZATION.md
4. .product/01_STATE.md, .engineering/MODULE_INDEX.md, DECISIONS.md, .plans/DS_IMPLEMENTATION_LOG.md
5. docs/SECURITY_AND_RELIABILITY.md, .plans/QA02S_DEPENDENCY_TRIAGE.md, MU00_ARCHITECTURE.md, MU01_AUTH_FOUNDATION.md, QA01_RUNTIME_ACCEPTANCE.md
## Done / evidence
Verified baseline 7576375: CI 49554165652 green Node22.23.5/npm10.9.9; backend 21/21, frontend 4/4, strict CRA build. Audit 49554165775 root prod 19 (3 critical,9 high), client prod 6 (0 critical,3 high). Browser/host/container acceptance still open.
QA02 closed (49550301270); MU00 source design, MU01A 9 mock tests verified; compatible lockfile candidate promoted exact hashes. User reported local Zerodha connection previously worked, not independent acceptance. Current app React18/CRA/MUI5/React Router6, Express4, Node22, file profiles + optional Mongo, legacy profile tokens, encrypted broker sessions. APP_AUTH_MODE=supabase intentionally fails. No cloud config or hosted auth, no data migration. TECH00 architecture and modernization documentation committed; no actual Node26/Vite/Express5 upgrade yet.
## Continue
TECH01 High first. Follow exact acceptance in next mission and TECH_MODERNIZATION.md. TECH02A/B → TECH03 → TECH04A/B/C → TECH05A/B → MU01B → MU02/MU03 → onboarding/broker/admin and existing DS/QA/REL. TECH06 selective Table/Virtual and incremental TS later. Node26 primary, Node24 fallback, npm retained, no Next.js/Start rewrite; TanStack Query accepted as target. Residual critical production Mongoose/MongoDB/proxy-addr require fixes or proven non-applicability; no forced downgrade or unreviewed major. No merge/deploy, real orders/sends/cloud mutation, no per-user env. Current auth guard remains.
## Local
Keep .env intact. Node22 baseline until TECH01 verifies new runtime; npm ci; npm ci --prefix client; npm run verify:local; npm run dev:all. Web :3000, API :5000/health. npm run broker:check redacted. No broker needed for daily mode. Browser/host/restore pending.
## Session
3–5 coherent missions or sooner if context/security boundary. New-session prompt .product/HANDOVER.md. Update exact HEAD/evidence and next mission before ending.
Historical full handover retained in Git at 7576375; older pending QA02 notes are superseded.
