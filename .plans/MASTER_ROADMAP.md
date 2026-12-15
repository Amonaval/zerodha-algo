# EquitySaar — canonical execution roadmap

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.
Updated 15 Dec 2026. Repo Amonaval/zerodha-algo. Active feature branch ds01-ds06-ui-transformation. main remains migration baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Resolve actual branch HEAD from Git before work; never trust a historical SHA as latest.
This document and .product/03_NEXT_MISSION.md supersede earlier roadmap priorities, not historical implementation evidence. Product: India-first daily direct-equity intelligence, not algorithmic trading. Core loop: sign in → connect/import/add stocks → Today → Why → explicit review → repeat on market sessions. 20–50 trusted pilot users for 30 days; design for 100+ self-service users, then scale if evidence warrants. ₹199/mo remains a hypothesis; no payments yet.

## Current authoritative priority (15 Dec 2026)
Baseline 7576375: CI [49554165652](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165652) green on Node22.23.5/npm10.9.9; both npm ci, syntax, backend 21/21, frontend 4/4, strict CRA build. [Audit 49554165775](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165775) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod). No browser/host/container acceptance.
TECH01 Node26/24 → TECH02A/B CRA-to-Vite → TECH03 Express5 → TECH04A/B/C React/MUI, router decision, TanStack Query → TECH05A/B quality/security → MU01B–MU07 and existing DS/REL sequence. TECH06 selective Table/Virtual, incremental TS and chart parity later with DS14. Detailed .plans/TECH_MODERNIZATION.md; current stack unchanged until implementation. No Next.js/Start rewrite.
MU00 design completed, MU01A verified, QA02S partially remediated; residuals continue with modernization. Read root ARCHITECTURE.md and DEVELOPER_GUIDE.md. Earlier chronological evidence below is preserved, not active instructions.

## Status language
SOURCE = committed source changes only; PARTIAL = unfinished implementation/coverage; USER = explicitly confirmed by user in local use, not comprehensive regression proof; VERIFIED = reproducible command/test or observed acceptance with evidence; PLANNED = not built. No mission is release-complete until its validation gate is passed and recorded.
## Implemented history / remaining gates
| Mission | State | Evidence / outstanding |
|---|---|---|
| DS00 | SOURCE | fb503d5 static audit; no visual baseline |
| DS01–05 | SOURCE | 10c0da7, b92c63f, 5363420, d977bcc, 6b091b7: theme, responsive shell, Today/My Stocks, Discover/Portfolio, charts/advanced screens; all original routes retained; browser and chart parity unverified |
| DS06 | PARTIAL | a965353 static validation; 24 token contrast pairs checked; no browser signoff; Inter not bundled, ECharts not migrated |
| DS07A/B | SOURCE | 395bc31, 4f2696c: logging, explicit Mongo config, no buffering, lazy routes, bounded retries; actual cold/warm timing and restart checks pending |
| DS08 | PARTIAL | af6e9de: quote budget/cache/backoff, owner radar/alert cadence, heatmap display preference; unify other pages/data providers, measure quote calls, holiday calendar |
| DS09A/B | SOURCE + USER | e3794f8: separate encrypted read-only profile session, state-bound callback; user reported connection worked after DS11 diagnostics; no independent provider, holdings, replay/revoke, production multi-user approval |
| DS10 | SOURCE | 9f1ad34 provisional EquitySaar brand; domain/trademark clearance pending |
| AX01 | PARTIAL | 24a5322 conservative per-symbol coverage & matching Telegram copy; verified NSE calendar, missing-data integrity, Telegram dedup/delivery still open |
| AX02 | PARTIAL | 040cf84 scoped in-process snapshot and watchlist queues; integration, load, cross-process/migration testing outstanding |
| AX03/04 | PARTIAL | 79872b3 persistence fail-closed, identity hardening and isolated paper ledger; backup/restore, recovery, full endpoint/socket security audit outstanding |
| AX05 | PARTIAL | 496888d explicit review event and mature cohort report; no real pilot metrics, validate activation instrumentation and calendar |
| QA01 | PARTIAL | 9b5c408 verification workflow, nodemon, docs. Both runs 49534318232 and 49545076916 failed at frontend npm ci; no test/build result |
| DS11A | SOURCE + USER | b77e9e3 setup diagnostics; user reported it worked; self-service UX remains MU work |
| QA02 | VERIFIED | 49548506209 green at 83f373f; fail-closed syntax + explicit strict build hardened and fixture tested; closure CI 49550301270 passed. See QA02_BUILD_RECOVERY.md |
| QA02S | PARTIAL | Compatible updates verified 7576375; root prod 19/client prod 6; critical residuals open |
| MU00 | SOURCE | Architecture contract abb2caf, target not deployed |
| MU01A | VERIFIED | 9 mock tests, combined CI 49554165652 green; unmounted middleware, no real provider |
| TECH00 | SOURCE | Modernization plan and architecture handbook committed; no runtime upgrade yet |

## Execution order — no parallel migration before gate
| Order | ID | Effort | Deliverable / acceptance |
|---:|---|---|---|
| 1 | QA02 / MU00 | High / Medium | Closed build gate / source design complete |
| 2 | QA02S / MU01A | High | Compatible patches verified; residuals open; mock identity foundation verified |
| 3 | TECH00 | Medium | Architecture, roadmap and developer documentation |
| 4 | TECH01 | Medium/High | Node26 primary, Node24 compatibility; frozen builds and tests |
| 5 | TECH02A/B | High | Inventory and migrate CRA to Vite, preserve SPA routes/assets/env/socket/production serving |
| 6 | TECH03 | High | Express5 plus backend security, transport and route parity |
| 7 | TECH04A | High | React19 and supported MUI upgrade increments |
| 8 | TECH04B | High | Router decision and migration; default staged supported React Router, TanStack Router only after spike |
| 9 | TECH04C | High | TanStack Query scoped server state and first core feature migrations |
| 10 | TECH05A/B | High | Modern test tooling and security maintenance; release gates |
| 11 | MU01B | High | Actual Supabase Auth Google/email verified sign-in, sign-out, recovery, session restore; explicit config approval |
| 12 | MU02 | High | PostgreSQL user-owned schema, migrations and repository adapters; dry-run import legacy JSON with counts/checksums/mode separation, no overwrite; reconcile backup/rollback |
| 13 | MU03 | High | enforce verified subject on every API; RLS ownership tests and role separation; protect sockets and legacy global endpoints; disable unsupported advanced tools rather than leak or fake data |
| 14 | MU04 / DS12 | High | onboarding choices: add watchlist, CSV/Excel holdings import, optional approved broker; preview, mapping, validation, confirmation, dedup/idempotency, no silent overwrites, holdings → selected stocks → first useful Today |
| 15 | MU05 / DS11B | High | approved multi-user Zerodha application, same-origin hosted callback, per-user encrypted session & expiry/revoke/reconnect; no user secrets or env per profile; explicit permission gate; manual/import fallback if approval pending |
| 16 | MU06 | High | minimal admin UI: user roster, registration toggle, optional pilot invites, integration policy, aggregate usage/errors; server-verified roles, audit, no credentials or holdings by default |
| 17 | DS13 / AX08–10 | High (split) | source-aware shared market data; daily default, cache/read cadence separate, broker/user private data separate; calendar and freshness contract; snapshot-backed Discover, historical watchlist intelligence, reliable per-profile brief. Verify provider terms |
| 18 | DS14 | High | measure cold/warm boot, shell, API latency, requests/minute, failure/retry, multi-user load; eliminate redundant calls; no guessed performance claims |
| 19 | DS15 / DS06 | High | running desktop/mobile visual review; preserve MUI, professional typography, consistent components; evaluate ECharts and bundled font only with lockfile/parity evidence; preserve data and capabilities |
| 20 | MU07 / QA03 | High (split) | independent API/RLS/socket/isolation, end-to-end tests, build, browser widths 390/768/1440 both themes, failure recovery, accessibility, migration reconciliation, host persistence/restore, no real orders |
| 21 | REL01 | High | approved private hosted pilot (20–50, 30 days), actual onboarding and metrics; release only after gates, no automatic main merge/deploy |

MU00–MU07 design: .plans/MULTI_USER_TRANSFORMATION.md. DS11–15 previously discussed are tracked here; DS12 absorbed into MU04, DS11B into MU05. Existing AX03–05 validation and AX06 onboarding, AX07 mode visibility, AX08 historical intelligence, AX09 Telegram, AX10 Discover stay open until corresponding acceptance tests; no duplicate missions needed. DS14/15 and optional chart work follow functional onboarding; TECH06 selective Table/Virtual and incremental TS may align with DS14.

## Non-negotiable gates
- Keep React/MUI/Node/Express; PostgreSQL/Supabase is target design, not deployed. CRA-to-Vite and Express5 modernization approved; no Next.js/TanStack Start rewrite. Keep app identity and data boundaries. One coherent commit per mission; batch small related fixes. Do not create new branches from stale main while this stack is unmerged. New work after approved merge uses short-lived feature branches from main.
- Secrets application-level only; no per-user .env, no keys in browser/logs/git. Do not touch live DB, connect real accounts, send Telegram, deploy, place orders, merge main or change provider accounts without explicit authorisation. Read-only connector is application-level restriction, not proof upstream token is read-only.
- Broker approval required before public multi-user flow; never reuse personal key for hundreds of users without provider approval. Provider data licensing/redistribution and applicable legal/privacy review before public pilot; verify current terms. No assumed free pricing.
- Pilot targets (hypotheses): >=70% activation (genuine tracked holdings + meaningful review); median <=3 min first value; >=60% useful insight over five sessions; week2 >=50%, week4 >=30% meaningful retention among mature cohorts; >=99% symbol-session evaluated; zero false quiet, privacy breaches, data loss. IST and verified sessions; do not treat a page view as review.
- No real money trading, F&O, payments, native mobile app, leaderboard, prediction chatbot or feature bloat. Responsive web first; keep advanced capability secondary.
- Closure: implementation, unit/integration tests, docs/guide, demo/playground where applicable, launch/feature flags, status and handover, independent runtime evidence. Never confuse commit with validation.

## QA02 evidence update (15 Dec 2026)
CI 49547688101 (9918030): root npm ci PASS, client npm ci PASS, backend syntax PASS, backend node:test 10/10 PASS, frontend Jest 4/4 PASS (2 suites). Strict CRA production build FAIL on ESLint warnings, not dependency resolution. QA02 follow-up 8fc24f9 removes identified unused imports/dead locals, stabilizes hook dependencies and names socket singleton; no lint rule suppression. New CI required; browser/regression acceptance pending.

### Additional integrity gates from QA02 source review
Before pilot, replace Settings legacy mock paper dashboard with actual per-profile ledger (or clearly hide unsupported view); no fabricated live P&L. Replace legacy profile selector global listing with verified self-account. These are MU03/QA03 acceptance cases, not closed by lint cleanup.

## QA02 closure evidence (15 Dec 2026)
CI run [49548506209](https://github.com/Amonaval/zerodha-algo/actions/runs/49548506209) at `83f373fba05f92a266724d0c4f41ad381b5da021` succeeded on Node 20.20.2 / npm 10.8.2: root and client npm ci, verify:local, backend tests 10/10, frontend Jest 4/4 (2 suites), CRA optimized build compiled successfully. The earlier YAML and ESLint failures are resolved on that revision. The previous syntax scan could fail open; this closure changes it to propagate failures and explicitly sets CI=true for the build. Two isolated regression tests passed locally on Node 22.16.0 (stub npm, real node --check). Full CI on the closure commit must be checked before MU00; no browser, host, live broker, or independent full local validation performed (GitHub DNS unavailable in container).

Install logs report root 28 advisories (9 moderate, 15 high, 4 critical) and client 100 (5 low, 54 moderate, 37 high, 4 critical). Counts are not exploitability findings. Track QA02S: obtain npm audit --json and npm audit --omit=dev --json for both packages, classify shipped/runtime/build-only dependency paths, verify applicability, fix or document residual risks with evidence; no blind audit fix --force. Triage during MU00 before dependency changes; resolve or explicitly review applicable high/critical risks before public pilot. Browserslist staleness and Actions Node 20 deprecation remain maintenance items.

## MU00 design checkpoint
QA02 CLOSED: CI [49550301270](https://github.com/Amonaval/zerodha-algo/actions/runs/49550301270) at 575b4729aa8afca4f818ffef94ab464bc294e9f1, Node 20.20.2/npm 10.8.2, both frozen installs passed, fail-closed syntax passed, backend 12/12 (including two harness tests), frontend 4/4, strict optimized CRA build passed. No browser or host acceptance. Root 28/client 100 advisories still require QA02S.
MU00 architecture contract written in MU00_ARCHITECTURE.md; design decisions and high-risk path inventory reviewed, exhaustive call-site isolation audit deferred to MU03. QA02S evidence collection and SDK/changelog check still required before MU01 dependency work. No cloud project selected. Next: QA02S then MU01 gated.

## QA02S and runtime compatibility checkpoint
Audit evidence reviewed and dependency paths prioritised in QA02S_DEPENDENCY_TRIAGE.md. Candidate workflow .github/workflows/dependency-candidate.yml generates targeted in-range lock updates and verifies them; promotion only after review. Node 22 CI/Docker target replaces EOL Node 20; verify new CI, container runtime still pending. MU01A mock-only identity foundation may proceed without dependency changes; actual SDK pin/install waits on candidate review, Node 22 verification and provider config approval.

MU01A source foundation implemented: see MU01_AUTH_FOUNDATION.md. Legacy mode unchanged by default; hosted startup explicitly blocked. Nine local isolated mock cases passed, full CI pending. MU01 remains partial; actual Google/email UI, SDK/project and integration not done. QA02S remediation candidate and Node22 gate remain open.

QA02S compatible update candidate passed and promoted subject to exact Git blob hash verification: root production 26→19, client 10→6; critical residuals unresolved. Node22 baseline CI 49553549904 passed. Keep remediation open, no public release. MU01B actual SDK integration remains gated.
