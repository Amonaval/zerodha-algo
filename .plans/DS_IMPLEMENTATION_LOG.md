# UI transformation implementation log

DS01 — implemented product-owned MUI themes, typography, shared components and development-only playground route; formatter tests added. System font fallback used (no bundled Inter asset). Chart container added; ECharts dependency not installed because lockfile regeneration requires a package environment. Build, browser and screenshots pending. DS02 next.

DS02 — responsive temporary mobile drawer and compact desktop rail, active route highlighting, persisted theme switch, accessible controls, restrained sign-in. All 16 original route declarations retained. Mode pending and ticker labels separated. Static edits only; browser checks pending. DS03 next.

DS03 — redesigned Today prioritisation and watchlist summary, shared prices/changes and responsive watchlist table, explicit unavailable states and collapsible advanced tools. Conservative wording replaces unsupported quiet-day claims; AX01 backend per-symbol coverage/freshness and Telegram contract still open. Existing endpoints and event names retained. Build/browser verification pending. DS04 next.

DS04 — shared headers for seven market/portfolio screens, more legible tables and heatmap, mode-aware notice via additive health operatingMode field, research-priority semantic colours and honest empty results. Existing charts/dependencies retained; no ECharts parity test or package installation. Runtime and accessibility checks pending. DS05 next.

DS05 — shared page headers and metric primitives across advanced routes, common theme-aware chart palette for existing Recharts plots, scrollable tables and tabs; no chart data or calculation changes. Corrected scanner icon import. Dependencies unchanged pending verified ECharts migration and unused-package analysis. Build and screenshots remain open. DS06 next.

DS06 — static review, route and navigation preservation verified, palette contrast verified, targeted fixes and theme test added. Runtime acceptance remains open; see DS06_VALIDATION.md. No claim of independent browser signoff. Next: run verification and fix defects, then AX01–05.

DS07A — targeted high-volume and sensitive log cleanup pushed; runtime diagnosis, quote scheduler, hosted broker integration and branding remain planned in DS07_RUNTIME_AND_BROKER.md. No local verification executed.

DS07B — route lazy-loading and nonblocking snapshot migration read, explicit MongoDB configuration (no implicit localhost), disabled Mongoose buffering, tick database guard, strategy opt-in, bounded socket reconnect, startup timing and log rotation. Local clone blocked by DNS; build/runtime measurements pending. Existing deployments relying on implicit MongoDB must set MONGODB_URI explicitly. Auto notification prompt removed; already granted notifications retained.

DS08 — quote coordinator with overlapping-symbol cache, same-request single flight, 500-symbol limit, serialized >=1.1s provider starts and failure backoff. Radar/alert polling disabled by default; persistent owner-only policy (30/60/300s), heatmap 5min, scanner watch 5min; heatmap display manual by default. Weekday time guard does not account for exchange holidays. Corrected nested Today query params. Existing quote consumers remain; no promise of tick-stream throttling or all-page display preferences. Added Node test cases; not executed on repository checkout. Owner requires OWNER_PROFILE and verified profile token.

DS09A/B — in-app Zerodha connection and explicit per-profile read-only isolation: profile-bound single-use callback state + HttpOnly cookie, AES-GCM encrypted session files, expected expiry, holdings preview and revoke. Default disabled; owner first, separate multi-profile feature flag. Legacy auth page retired; global Kite requires opt-in and legacy order/auth routes gated. No actual broker connection, provider test, hosted callback or public multi-user approval performed. Existing global market service not fed by user tokens. Broker settings and verification documented in DS09_BROKER_SETUP.md.

DS10 — configurable working display name EquitySaar, updated app shell, sign-in, document title and Telegram heading; package names, local storage keys, routes, repository and data layout unchanged. Previous candidate names ArthLens, NiveshIQ and NiveshLens already in public use. Preliminary exact-name web search for EquitySaar did not return matches, not a trademark/domain clearance. Final brand approval pending.

AX01 — conservative completed-weekday comparison coverage, per-symbol failure/delay/unknown/insufficient states, quiet only for fully evaluated monitored signals, Telegram matches contract, optional market context bounded at 2.5s and no implicit scan on Today. Missing VIX and breadth no longer inferred as normal/bearish. Added coverage tests. Verified exchange holiday calendar remains open (conservative delay); full runtime and Telegram delivery verification not executed.

AX02 — target-aware snapshot single-flight and per-mode serialized writers, mode-captured directories and evidence, retained unrelated failure/invalid state, per-profile serialized add/remove and cap enforcement, invalid symbol distinction and safe corrupt-watchlist failure. New queue tests; snapshot/controller integration and performance not yet verified. Long provider validation can still delay add (bounded provider retries); multi-process writes unsupported.

AX03/AX04 safety batch — persistence mount now fails closed on configured hosts, hosted profile auth cannot be disabled, conflicting identity rejected, owner name reserved with separate OWNER_INVITE_CODE, signup serialized, quick paper trades use the profile-specific virtual ledger and shared mutation queue, read-only broker guests disallowed. No host deployment, mount/restart/restore exercise or exhaustive security audit executed. Profile recovery and legacy global endpoints still require separate testing; no production approval.

AX05 — explicit Today review event, watchlist-ready proxy, IST dates and mature session windows in pilot usage report; guest/owner exclusions and optional verified exchange calendar. No pilot users or outcome data collected. Current activation proxy and weekday fallback are provisional; measure real cohort before decision.

QA01 — added source-only Nodemon watch, normal dual-process startup, explicit safe .env defaults, local verification script and CI workflow. Disabled scheduled Telegram by default. Updated all living docs. No local dependency install, build or browser execution (DNS blocked); CI result and independent runtime acceptance remain outstanding.

DS11A — broker configuration diagnostics, distinct API/profile/configuration states, safe local preflight script and check-again UI. No credential changes or actual brokerage connection. Runtime verification pending; prior CI failed at client lockfile installation (missing yaml). No bypass of profile authorization added.

15 Dec follow-up: user confirmed local Zerodha flow worked after DS11A. QA02 candidate 9918030 addresses CI missing YAML peer; no verified pass. Consolidated plan in MASTER_ROADMAP.md, multi-user target in MULTI_USER_TRANSFORMATION.md. Current next mission QA02; all prior validation gaps retained. No Supabase integration/deployment or real credentials touched.

## QA02 evidence update (15 Dec 2026)
CI 49547688101 (9918030): root npm ci PASS, client npm ci PASS, backend syntax PASS, backend node:test 10/10 PASS, frontend Jest 4/4 PASS (2 suites). Strict CRA production build FAIL on ESLint warnings, not dependency resolution. QA02 follow-up 8fc24f9 removes identified unused imports/dead locals, stabilizes hook dependencies and names socket singleton; no lint rule suppression. New CI required; browser/regression acceptance pending.

## QA02 closure evidence
CI run [49548506209](https://github.com/Amonaval/zerodha-algo/actions/runs/49548506209) at `83f373fba05f92a266724d0c4f41ad381b5da021` succeeded on Node 20.20.2 / npm 10.8.2: root and client npm ci, verify:local, backend tests 10/10, frontend Jest 4/4 (2 suites), CRA optimized build compiled successfully. The earlier YAML and ESLint failures are resolved on that revision. The previous syntax scan could fail open; this closure changes it to propagate failures and explicitly sets CI=true for the build. Two isolated regression tests passed locally on Node 22.16.0 (stub npm, real node --check). Full CI on the closure commit must be checked before MU00; no browser, host, live broker, or independent full local validation performed (GitHub DNS unavailable in container).

Install logs report root 28 advisories (9 moderate, 15 high, 4 critical) and client 100 (5 low, 54 moderate, 37 high, 4 critical). Counts are not exploitability findings. Track QA02S: obtain npm audit --json and npm audit --omit=dev --json for both packages, classify shipped/runtime/build-only dependency paths, verify applicability, fix or document residual risks with evidence; no blind audit fix --force. Triage during MU00 before dependency changes; resolve or explicitly review applicable high/critical risks before public pilot. Browserslist staleness and Actions Node 20 deprecation remain maintenance items.

MU00 (Medium) — architecture/migration spike; start only after confirming closure-commit CI is green. Inventory profile-scoped files, routes, cron, socket and caches; plan verified UUID ownership, migration manifest/counts/checksums, recovery and rollback; review current official Supabase guidance and security skill, no cloud mutations or live data transfer. QA02S audit triage is a companion task; MU01 follows only after MU00 design and explicit configuration approval where needed.

QA02 — final CI 49550301270 passed both npm ci, syntax, 12/12 backend tests, 4/4 frontend tests, strict build. MU00 — source-reviewed architecture contract committed abb2caf, no runtime changes. QA02S — branch-only evidence collector committed cac65d6; actual four report review pending, no upgrades.

QA02S path triage and Node22 candidate ab41b93; no lock changes. MU01A early runtime guard and isolated verified-identity middleware, nine local mock cases passed, full CI pending. No hosted enable or real Supabase flow.

QA02S: Node22 baseline green, targeted npm candidate 49553550163 green; exact reviewed candidate lockfiles promoted, residual high/critical findings open, full CI pending.
