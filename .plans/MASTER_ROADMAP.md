# EquitySaar — canonical execution roadmap
Updated 15 Dec 2026. Repo Amonaval/zerodha-algo. Active feature branch ds01-ds06-ui-transformation. main remains migration baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Resolve actual branch HEAD from Git before work; never trust a historical SHA as latest.
This document and .product/03_NEXT_MISSION.md supersede earlier roadmap priorities, not historical implementation evidence. Product: India-first daily direct-equity intelligence, not algorithmic trading. Core loop: sign in → connect/import/add stocks → Today → Why → explicit review → repeat on market sessions. 20–50 trusted pilot users for 30 days; design for 100+ self-service users, then scale if evidence warrants. ₹199/mo remains a hypothesis; no payments yet.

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
| QA02 | ACTIVE | 9918030 targeted missing YAML peer candidate; inspect actual CI; no passing result yet. See QA02_BUILD_RECOVERY.md |

## Execution order — no parallel migration before gate
| Order | ID | Effort | Deliverable / acceptance |
|---:|---|---|---|
| 1 | QA02 | High | clean npm ci both packages; backend syntax/tests; Jest and production build; fix real defects, retain lockfiles; record exact results |
| 2 | MU00 | Medium | architecture/migration spike, inventory every profile-scoped path, authentication/storage design & rollback, obtain explicit project/config before cloud mutation |
| 3 | MU01 | High | Supabase Auth Google/email verified sign-in, sign-out, session restoration, recovery; local/test fixtures; app account UUID; no invite code required for public mode; pilot optional invites managed in DB |
| 4 | MU02 | High | PostgreSQL user-owned schema, migrations and repository adapters; dry-run import legacy JSON with counts/checksums/mode separation, no overwrite; reconcile backup/rollback |
| 5 | MU03 | High | enforce verified subject on every API; RLS ownership tests and role separation; protect sockets and legacy global endpoints; disable unsupported advanced tools rather than leak or fake data |
| 6 | MU04 / DS12 | High | onboarding choices: add watchlist, CSV/Excel holdings import, optional approved broker; preview, mapping, validation, confirmation, dedup/idempotency, no silent overwrites, holdings → selected stocks → first useful Today |
| 7 | MU05 / DS11B | High | approved multi-user Zerodha application, same-origin hosted callback, per-user encrypted session & expiry/revoke/reconnect; no user secrets or env per profile; explicit permission gate; manual/import fallback if approval pending |
| 8 | MU06 | High | minimal admin UI: user roster, registration toggle, optional pilot invites, integration policy, aggregate usage/errors; server-verified roles, audit, no credentials or holdings by default |
| 9 | DS13 / AX08–10 | High (split) | source-aware shared market data; daily default, cache/read cadence separate, broker/user private data separate; calendar and freshness contract; snapshot-backed Discover, historical watchlist intelligence, reliable per-profile brief. Verify provider terms |
| 10 | DS14 | High | measure cold/warm boot, shell, API latency, requests/minute, failure/retry, multi-user load; eliminate redundant calls; no guessed performance claims |
| 11 | DS15 / DS06 | High | running desktop/mobile visual review; preserve MUI, professional typography, consistent components; evaluate ECharts and bundled font only with lockfile/parity evidence; preserve data and capabilities |
| 12 | MU07 / QA03 | High (split) | independent API/RLS/socket/isolation, end-to-end tests, build, browser widths 390/768/1440 both themes, failure recovery, accessibility, migration reconciliation, host persistence/restore, no real orders |
| 13 | REL01 | High | approved private hosted pilot (20–50, 30 days), actual onboarding and metrics; release only after gates, no automatic main merge/deploy |

MU00–MU07 design: .plans/MULTI_USER_TRANSFORMATION.md. DS11–15 previously discussed are tracked here; DS12 absorbed into MU04, DS11B into MU05. Existing AX03–05 validation and AX06 onboarding, AX07 mode visibility, AX08 historical intelligence, AX09 Telegram, AX10 Discover stay open until corresponding acceptance tests; no duplicate missions needed. DS14/15 and optional chart work follow functional onboarding, not block QA02.

## Non-negotiable gates
- Keep React/MUI/Node/Express; PostgreSQL/Supabase is target design, not deployed. No unnecessary framework migration. One coherent commit per mission; batch small related fixes. Do not create new branches from stale main while this stack is unmerged. New work after approved merge uses short-lived feature branches from main.
- Secrets application-level only; no per-user .env, no keys in browser/logs/git. Do not touch live DB, connect real accounts, send Telegram, deploy, place orders, merge main or change provider accounts without explicit authorisation. Read-only connector is application-level restriction, not proof upstream token is read-only.
- Broker approval required before public multi-user flow; never reuse personal key for hundreds of users without provider approval. Provider data licensing/redistribution and applicable legal/privacy review before public pilot; verify current terms. No assumed free pricing.
- Pilot targets (hypotheses): >=70% activation (genuine tracked holdings + meaningful review); median <=3 min first value; >=60% useful insight over five sessions; week2 >=50%, week4 >=30% meaningful retention among mature cohorts; >=99% symbol-session evaluated; zero false quiet, privacy breaches, data loss. IST and verified sessions; do not treat a page view as review.
- No real money trading, F&O, payments, native mobile app, leaderboard, prediction chatbot or feature bloat. Responsive web first; keep advanced capability secondary.
- Closure: implementation, unit/integration tests, docs/guide, demo/playground where applicable, launch/feature flags, status and handover, independent runtime evidence. Never confuse commit with validation.

## QA02 evidence update (15 Dec 2026)
CI 49547688101 (9918030): root npm ci PASS, client npm ci PASS, backend syntax PASS, backend node:test 10/10 PASS, frontend Jest 4/4 PASS (2 suites). Strict CRA production build FAIL on ESLint warnings, not dependency resolution. QA02 follow-up 8fc24f9 removes identified unused imports/dead locals, stabilizes hook dependencies and names socket singleton; no lint rule suppression. New CI required; browser/regression acceptance pending.

### Additional integrity gates from QA02 source review
Before pilot, replace Settings legacy mock paper dashboard with actual per-profile ledger (or clearly hide unsupported view); no fabricated live P&L. Replace legacy profile selector global listing with verified self-account. These are MU03/QA03 acceptance cases, not closed by lint cleanup.
