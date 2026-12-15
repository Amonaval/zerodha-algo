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
