# EquitySaar — canonical execution roadmap

TECH01 through TECH04B verified in CI. TECH04C core scope passed application CI and bounded browser acceptance. TECH05A/B permanent application, dependency and container CI verified; bounded TECH05B security/runtime and profile restore passed. TECH05A/B bounded modernization acceptance is VERIFIED, including interactive paper lifecycle, simulated ambiguous mode transition and maintenance proposal. MU01B isolated account preview and password login mock CI verified; real test-account sign-in user-reported PASS. MU02A offline inventory CI verified; MU02B/MU03/MU04 bounded synthetic CI and Alice/Bob user acceptance verified at 6775b21. Real development A/B Data API acceptance and browser/native CSV user-reported PASS (fdf726e CI green). CLI migration registration, direct XLSX, legacy reconciliation and full restore outstanding. MU05A synthetic connection and approval-required status source implemented; private personal owner authorization and holdings fetch user-reported PASS; read-only holdings reconciliation CI verified, advisory import review and acquisition-cost portfolio intelligence CI verified; MU06A synthetic administration CI verified; DS13A personalized account Today CI verified via VALUE00; VALUE01 daily pulse CI verified; VALUE02 CI verified; VALUE03–04 daily briefing CI verified on Linux; Windows compatibility follow-up CI verified; protected safe import/provenance, real revoke/negative acceptance, multi-user approval/private vault pending. Full recovery and real multi-user/provider acceptance remain MU02/QA03. [Implementation evidence](DS_IMPLEMENTATION_LOG.md).

Updated 15 Dec 2026. Repo Amonaval/zerodha-algo. Active feature branch ds01-ds06-ui-transformation. main remains migration baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Resolve actual branch HEAD from Git before work; never trust a historical SHA as latest.
This document and .product/03_NEXT_MISSION.md supersede earlier roadmap priorities, not historical implementation evidence. Product: India-first daily direct-equity intelligence, not algorithmic trading. Core loop: sign in → connect/import/add stocks → Today → Why → explicit review → repeat on market sessions. 20–50 trusted pilot users for 30 days; design for 100+ self-service users, then scale if evidence warrants. ₹199/mo remains a hypothesis; no payments yet.

## Current authoritative priority — four commercial MVPs (16 Dec 2026)

Founder mandate: one sophisticated EquitySaar product, the existing App.jsx UI, not a parallel account application. Investment return is validated usefulness, repeat use, willingness to pay and sustainable operating cost; not number of completed missions. See [leadership mandate](../AGENTS.md). The following four outcomes supersede remaining historical execution priorities (not mandatory security, financial, recovery, or provider gates).

| Order | Outcome | Minimum acceptance / stop condition |
|---|---|---|
| MVP01 — Unified product | Reuse existing shell/navigation/theme and existing routes with verified account session. Make root UI the only end-user entry; account preview remains test harness only. Integrate a first safe vertical slice of Today, My Stocks, Portfolio and Settings using shared workspace state. | Local port 3000 root sign-in, canonical existing shell, logout and refresh, existing route visibility, authenticated same-origin API, negative A/B isolation; unavailable legacy APIs explicitly gated, no private fallback. Demonstrate actual canonical browser journey on desktop/mobile. |
| MVP02 — Reuse and complete core capabilities | Connect existing My Stocks, Portfolio, Today, Settings to verified account-backed holdings/watchlist, CSV, read-only approved personal broker, meaningful intelligence. Preserve advanced research/analytics routes and UI; reuse pure computation and selectively integrate safe modules. | User adds/imports in existing Portfolio, sees same holdings in Today/My Stocks; explicit broker reconciliation/no overwrite, private data isolation, legacy capability parity matrix and no duplicated product UI. Advanced unsafe integrations remain visibly unavailable, not silently deleted. |
| MVP03 — Shared real intelligence | Demand-driven approved stock/dataset observations with persistent shared cache, in-flight dedup, stale/error coverage, explicit daily budget, supported Nifty 500 universe; reuse existing calculations and VALUE01–04. Approved actual data, not synthetic-only, is the priority. | Five overlapping accounts trigger one eligible refresh per symbol/dataset/window, zero fresh-cache provider fetches; verify source rights/cost and accuracy, useful daily experience with actual data. No permission to call provider implied. |
| MVP04 — Deployment and pilot | One HTTPS product, one public URL, one deployable/start command, Supabase isolation, secure sessions, restore and monitoring; minimum consented usage/feedback and cost evidence. | Local release candidate then explicit deployment/provider approval; 5–10 trusted users, measured time-to-value, repeat use, useful insights and willingness-to-pay conversations. No additional feature expansion until pilot evidence. |

Run the cheapest provider-rights/cost feasibility investigation alongside MVP01, before committing integration effort to any paid source. Prepare deployment early, but do not publish without approval. Scope 500 is an upper bound for initial coverage, not a requirement to prefetch every symbol; no unverified index membership claims. Keep user holdings outside coverage intact. Pricing ₹199/month is an untested hypothesis, not a forecast. No payments build until willingness to pay is evidenced. Do not turn MVP outcomes into another open-ended technical backlog. Required non-negotiable gates below remain in force.

## Historical daily-value pilot priority (16 Dec 2026; completed source baseline)

The VALUE work below is historical foundation and is to be integrated into the canonical app under the four-MVP priority above. North star: meaningful personalized investor briefing in 90–300 seconds per market day. Prioritize breadth, reuse pure calculations, and defer advanced reconciliation, live admin, advanced charts/backtesting, broad modernization and automation until real demand.

| Mission | Status | Outcome |
|---|---|---|
| VALUE00 | VERIFIED | Recover DS13A browser regression and establish this priority |
| VALUE01 | VERIFIED | Daily market/portfolio pulse from approved EOD observations; explicit missing/stale coverage, no fictitious live data |
| VALUE02 | VERIFIED | Top personalized material price/volume observations, plain-language reasons, no trade signals |
| VALUE03 | VERIFIED | Relevant company filings/results/events, original evidence links, explicit missing coverage |
| VALUE04 | VERIFIED (Linux and Windows follow-up) | Concise mobile-first briefing, optional detail, completion/feedback, quick setup |
| VALUE05 | PLANNED | Independent release/security/recovery and approved 5–10 user pilot; observe before expansion |

Data source rights and accuracy are mandatory: no unauthorized scraping, real provider calls, publication/deployment or cloud mutation. A locally supplied approved EOD file and isolated synthetic fixture are acceptable initial source paths, not an automatic live feed. Target first useful insight within 90 seconds after setup, daily completion under five minutes, meaningful insight at least three of five sessions, voluntary repeat use, zero false quiet. Measure with actual users; do not claim retention from tests.

See [daily briefing guide](../docs/DAILY_VALUE.md) for implementation and approved local input. Automated data acquisition, actual daily usefulness and release acceptance are open.

## Historical execution priority (15 Dec 2026)

TECH01 Node26/24 → TECH02A/B CRA-to-Vite → TECH03 Express5 → TECH04A/B/C React/MUI, router decision, TanStack Query → TECH05A/B quality/security → MU01B–MU07 and existing DS/REL sequence. TECH06 selective Table/Virtual, incremental TS and chart parity later with DS14. See [acceptance criteria](TECH_MODERNIZATION.md) and [implemented state](../.product/01_STATE.md). No Next.js/Start rewrite.
MU00 design completed, MU01A verified, QA02S partially remediated; residuals continue with modernization. Read root ARCHITECTURE.md and DEVELOPER_GUIDE.md. Earlier chronological evidence below is preserved, not active instructions.

## Product-first execution policy (approved 15 Dec 2026)
With bounded TECH05 acceptance verified, prioritize the user journey: verified sign-in → safe account storage/isolation → manual/import onboarding → approved broker connection → actionable daily research → visual polish. Target roughly 60% product/UX, 25% backend/architecture, 15% quality/security across the upcoming phase, not a quota that overrides safety gates. Deliver a demonstrable user outcome with each product mission; where prerequisite-only, state explicitly what remains unavailable. Defer optional Table/Virtual, ECharts replacement, mass TypeScript conversion and framework rewrites until a measured product need and parity justify them. No extra modernization missions solely to upgrade versions. Show the new workflow in isolated browser acceptance and document what users can now do, engineering changes, evidence and blockers separately. Keep the existing MU security sequence and approval boundaries.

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
| QA02S | VERIFIED (high/critical gate) | Current production high/critical findings cleared in dependency and runtime-image scans; moderate review remains. See implementation evidence. |
| MU00 | SOURCE | Architecture contract abb2caf, target not deployed |
| MU01A | VERIFIED | 9 mock tests, combined CI 49554165652 green; unmounted middleware, no real provider |
| TECH00 | SOURCE | Modernization plan and architecture handbook committed; no runtime upgrade in that mission |
| TECH05A/B | VERIFIED (bounded) | Application/browser, typecheck, audit/SBOM, image/runtime and profile restore gates passed; maintenance proposal documented. Full recovery and hosted isolation remain release gates. |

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
| 8 | TECH04B | High | Declarative React Router 8, history and callback parity |
| 9 | TECH04C | High | TanStack Query scoped server state and first core feature migrations |
| 10 | TECH05A/B | High | Modern test tooling and security maintenance; release gates |
| 11 | MU01B | High | Phase 1 Supabase password sign-in, sign-out and session restore; actual test-account acceptance pending; Google/OTP/recovery deferred to pilot readiness |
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

### Additional integrity gates from QA02 source review
Before pilot, replace Settings legacy mock paper dashboard with actual per-profile ledger (or clearly hide unsupported view); no fabricated live P&L. Replace legacy profile selector global listing with verified self-account. These are MU03/QA03 acceptance cases, not closed by lint cleanup.
