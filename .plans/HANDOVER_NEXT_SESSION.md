# EquitySaar — current handover (15 Dec 2026)
Repository Amonaval/zerodha-algo; branch ds01-ds06-ui-transformation; main baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Resolve latest remote HEAD; do not rely on historical SHA. Before closure, branch was 22 commits ahead and 0 behind main.

## Read order
1. AGENTS.md / CLAUDE.md
2. .product/03_NEXT_MISSION.md and .plans/MASTER_ROADMAP.md
3. .product/01_STATE.md and .plans/DS_IMPLEMENTATION_LOG.md
4. .engineering/MODULE_INDEX.md, ARCHITECTURE.md, DECISIONS.md
5. .plans/QA02_BUILD_RECOVERY.md, QA01_RUNTIME_ACCEPTANCE.md and MULTI_USER_TRANSFORMATION.md

## Current evidence
CI run [49548506209](https://github.com/Amonaval/zerodha-algo/actions/runs/49548506209) at `83f373fba05f92a266724d0c4f41ad381b5da021` succeeded on Node 20.20.2 / npm 10.8.2: root and client npm ci, verify:local, backend tests 10/10, frontend Jest 4/4 (2 suites), CRA optimized build compiled successfully. The earlier YAML and ESLint failures are resolved on that revision. The previous syntax scan could fail open; this closure changes it to propagate failures and explicitly sets CI=true for the build. Two isolated regression tests passed locally on Node 22.16.0 (stub npm, real node --check). Full CI on the closure commit must be checked before MU00; no browser, host, live broker, or independent full local validation performed (GitHub DNS unavailable in container).

Install logs report root 28 advisories (9 moderate, 15 high, 4 critical) and client 100 (5 low, 54 moderate, 37 high, 4 critical). Counts are not exploitability findings. Track QA02S: obtain npm audit --json and npm audit --omit=dev --json for both packages, classify shipped/runtime/build-only dependency paths, verify applicability, fix or document residual risks with evidence; no blind audit fix --force. Triage during MU00 before dependency changes; resolve or explicitly review applicable high/critical risks before public pilot. Browserslist staleness and Actions Node 20 deprecation remain maintenance items.

DS00–DS11A and AX01–05 remain source/partial except specific verified gates. User reported individual local Zerodha connection worked after diagnostics. File-based profiles and encrypted per-profile broker sessions remain; Supabase Auth/PostgreSQL, self-service import/admin and approved platform connection not implemented. No per-user .env. No real orders, sends, cloud mutations, deployment, or merge.

## Continue
MU00 (Medium) — architecture/migration spike; start only after confirming closure-commit CI is green. Inventory profile-scoped files, routes, cron, socket and caches; plan verified UUID ownership, migration manifest/counts/checksums, recovery and rollback; review current official Supabase guidance and security skill, no cloud mutations or live data transfer. QA02S audit triage is a companion task; MU01 follows only after MU00 design and explicit configuration approval where needed.

## Local
Keep existing .env intact. npm ci; npm ci --prefix client; npm run verify:local; npm run dev:all. Web :3000, API :5000/health. npm run broker:check prints no secrets. See DS09_BROKER_SETUP.md. Do not delete valid profile auth for troubleshooting. No broker needed for daily mode. Browser/host/restore acceptance remains required. No pilot signoff from build results.

Short prompt: .product/HANDOVER.md.

## Latest checkpoint — supersedes earlier pending CI statements
QA02 CLOSED: CI [49550301270](https://github.com/Amonaval/zerodha-algo/actions/runs/49550301270) at 575b4729aa8afca4f818ffef94ab464bc294e9f1, Node 20.20.2/npm 10.8.2, both frozen installs passed, fail-closed syntax passed, backend 12/12 (including two harness tests), frontend 4/4, strict optimized CRA build passed. No browser or host acceptance. Root 28/client 100 advisories still require QA02S.
MU00 source design is in .plans/MU00_ARCHITECTURE.md; next QA02S then MU01. Keep sessions to about 3–5 coherent missions, or switch sooner at architecture/security boundaries if context is crowded; record current HEAD, exact evidence, blockers, next prompt. No runtime migration or project configured.

QA02S collection commit cac65d6: .github/workflows/dependency-audit.yml, .plans/QA02S_DEPENDENCY_TRIAGE.md. Audit run 49552598062 and verification 49552597903 were in progress when checked; inspect actual conclusions. No advisory classifications yet. MU01 SDK dependency work is gated on evidence review. No cloud or runtime changes.

Latest QA02S: evidence collected, production-path triage recorded. Candidate workflow generates compatible targeted update delta for review, no auto-push. Node 22 CI/Docker target required for SDK >=2.110.0; verify new CI and container later. MU01A mock foundation can proceed, MU01B actual SDK/UI gated.

MU01A: MU01A source foundation: app-auth-mode.js rejects supabase/unknown modes before legacy routes/services/jobs/sockets load. verified-identity.js accepts only bounded single Bearer JWT syntax, delegates verification to injected trusted getUser(token), rejects legacy identity mixing, provider errors/timeouts and unverified/anonymous users, attaches only immutable verified UUID, never tokens or metadata. Middleware unmounted; no real SDK/project. Nine isolated mock tests passed locally on Node 22.16.0 (equivalent test source; remote full CI required). This does not establish real JWT verification, session revocation, route isolation or UI auth. SDK adapter must be bound to fixed approved project, use bounded abortable transport, validate actual response fields, and test expiry/wrong-project/provider failures with approved isolated environment. No hosted enable until MU03.
See MU01_AUTH_FOUNDATION.md. Candidate CI 49553550163, Node22 verification 49553549904; inspect actual outcomes, no claim of dependency fixes. Next QA02S candidate review then MU01B. Do not enable hosted mode.

QA02S candidate promotion: Candidate CI 49553550163 passed on Node22.23.5/npm10.9.9; both npm ci, backend 12/12, frontend 4/4, strict build. Targeted compatible lock delta generated by npm: root 25 package entries changed, client 12, no manifest changes. Direct upgrades root axios 1.22.0, compression 1.8.2, express 4.22.3, mongoose 7.8.17, socket.io 4.8.4, ws 8.23.2; client axios 1.22.0, react-router-dom 6.30.6, socket.io-client 4.8.4. Lockfile content reconstructed from candidate logs and must match exact CI Git blob hashes before ref update. Candidate root full 21 (4 critical,10 high), prod 19 (3 critical,9 high); client full 97 (4 critical,36 high), prod 6 (0 critical,3 high). Prior root full 28/prod 26; client full 100/prod 10. No claim of vulnerability-free release. Residual root production critical mongodb/mongoose (audit suggests mongoose 9.13.5 major) and proxy-addr; high engine.io, nested ws, socket.io-parser, brace-expansion/minimatch, ip-address, js-yaml, picomatch, serialize-javascript (audit suggests KiteConnect downgrade). Client residual high react-router (audit suggests v7 major), socket.io-parser, nested ws. Next targeted transitive patch exploration; separate major compatibility missions, review real runtime exposure. Full CI on promoted HEAD including MU01A tests required. No live integration/browser/container test yet.
