# Engineering decisions — current overrides

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.

D10: daily equity research + secondary paper tools, no real orders. D11: retain MUI/React/Node; no framework migration. D12: Supabase Auth/PostgreSQL target for self-service, supersedes file-based decision for hosted scale; migration not built, JSON remains source until reconciled. D13: single approved application broker key + separate encrypted per-user session; no personal per-user env, public broker off until approval. D14: daily shared data, separate display vs server cadence. D15: QA02 frozen clean install and test gate before auth migration. D16: no main merge/deploy without acceptance; source status not verification.

---
## Historical reference (prior sections; current summary above and master roadmap take precedence)

# Engineering Decisions

Key architectural decisions, their rationale, and trade-offs.

---

## D-1: File-Based Profiles Instead of MongoDB

**Decision:** Profile data (config, strategies, trades, journal) stored as JSON files in `profiles/{name}/`, not in MongoDB collections.

**Why:** Simpler to inspect, edit, and backup manually. Personal tool — no need for multi-process access or atomic writes. JSON files work fine for 2 users with low write frequency.

**Trade-off:** No querying. Performance stats require reading the entire trades.json file. If trades.json grows to 10,000+ rows, switch to a MongoDB `Trade` collection filtered by profile name.

**When to revisit:** If a profile's `trades.json` exceeds 1 MB or stats calculation becomes slow (> 1s).

---

## D-2: Demo Mode via isDemoMode() Guard

**Decision:** A single boolean check (`isDemoMode()` in `kite.config.js`) routes all Kite API calls to MockService when no API key is configured.

**Why:** Development and testing shouldn't require real Kite credentials. Same code path runs in both modes.

**Trade-off:** MockService data is static. Demo mode doesn't reflect real market conditions. This is intentional.

**Implication:** Any new service that calls `kiteService.getQuote()` or `kiteService.placeOrder()` automatically gets mock data in demo mode — no additional changes needed.

---

## D-3: Services Instantiated in server.js, Injected via app.locals

**Decision:** All stateful services (TickerService, StrategyService, etc.) are created once in `server.js` and passed to routes via `app.locals`.

**Why:** Avoids singletons at the module level. Makes dependencies explicit and testable. Each service gets the same Socket.io `io` instance for real-time push.

**Trade-off:** `app.locals` is global to the Express app. For a larger system, use dependency injection. Fine for personal use.

---

## D-4: Paper Trading Defaults to True

**Decision:** New profiles created via `create-profile.js` default to `"paperTrading": true`.

**Why:** Safety. The user must explicitly opt into real money trading. No accidental live orders.

**Trade-off:** None — this is the right default.

**To enable live trading:** Edit `profiles/{name}/config.json`, set `"paperTrading": false`, AND ensure Kite access token is valid.

---

## D-5: VIX Fetched via NSE HTML Scrape

**Decision:** VixService fetches India VIX by scraping the NSE India website, not via an official API.

**Why:** NSE doesn't provide a free public VIX API. Kite Connect's historical API provides VIX candles but not live VIX without a subscription.

**Trade-off:** Fragile — will break if NSE changes their page structure. Fallback: use last known VIX value.

**When to fix:** If VIX stops updating, check the NSE page structure and update the CSS selector in `vix.service.js`.

---

## D-6: Strategy Conditions Stored as JSON Rules

**Decision:** Strategy entry/exit conditions are stored as arrays of `{ indicator, operator, value }` objects, not as code.

**Example:**
```json
[
  { "indicator": "rsi", "operator": "<", "value": 30 },
  { "indicator": "volumeVsAvg", "operator": ">", "value": 1.5 }
]
```

**Why:** Strategies can be created via the UI without writing code. Conditions are serializable to JSON for storage in MongoDB and profile files.

**Trade-off:** Cannot express complex multi-step logic (e.g., "RSI was below 30 three bars ago"). Complex strategies need a code-based condition function. This is not yet supported.

---

## D-7: Socket.io for Real-Time, Axios for Data Fetch

**Decision:** Real-time streaming (ticks, radar, alerts) uses Socket.io events. CRUD operations (create strategy, place order) use REST via Axios.

**Why:** Clean separation. REST for commands/queries, WebSocket for streaming data. Follows standard practice.

**Trade-off:** Clients must maintain both a REST session and a Socket.io connection. Acceptable for a single-page app.

---

## D-8: React with Local State (No Redux)

**Decision:** Each component manages its own state with `useState` and `useEffect`. No Redux, Zustand, or Context API.

**Why:** Personal tool, small team, low complexity. Redux adds ceremony without benefit at this scale.

**Trade-off:** Shared state (e.g., active profile name) is not shared between components. Currently, the profile must be selected in Settings and each component fetches data independently.

**When to fix:** If components start needing the same state (e.g., current profile name, VIX level, paper trading balance shown in the header), add a lightweight Context.

---

## D-9: Single Node Process, No Queue

**Decision:** All services (strategy evaluation, radar scan, VIX fetch) run as `setInterval` loops inside the same Node.js process.

**Why:** Simple. For 2 users and < 50 subscribed instruments, one process handles the load easily.

**Trade-off:** A crash in one service (uncaught exception) can take down the whole server. Services don't have isolated failure domains.

**When to revisit:** If the instrument universe grows to 500+ symbols, or if strategy evaluation logic becomes CPU-intensive (e.g., backtesting).

## D17 — QA02 verification and dependency risk
Strict CI=true build locally and in CI; propagate syntax errors from find. No application dependencies changed by closure. Advisory counts must be triaged by dependency path and actual exposure; no broad forced upgrade or unverified release. QA02S tracked in MASTER_ROADMAP; browser, host, isolation and restore gates remain independent.

## D18 — MU00 hosted ownership boundary
Explicit legacy vs hosted mode (legacy default), hosted default-deny until each route classified, verified account UUID from Auth, request-scoped user JWT with RLS, private broker and admin stores. No global order engine, custom executable strategy or shared private broadcasts in hosted mode. Reversible offline migration with explicit consent, deterministic manifest and reconciliation. See MU00_ARCHITECTURE.md; design only.

## D19 — Hosted auth foundation safety
Do not mount incomplete hosted auth on legacy global APIs. APP_AUTH_MODE defaults to legacy and rejects supabase/unknown before startup; future separate hosted entry point needs default-deny and isolation review. No identity from request profile strings or metadata; trusted provider verified UUID only. SDK and transport integration deferred to MU01B.

## D20 — Supported stack and SPA choice (TECH00)
Node26 primary, Node24 fallback; Vite instead of CRA; Express5; supported React/MUI. Keep one same-origin SPA/API, no Next.js or TanStack Start now; public SEO portal may revisit. TanStack Query for server state, selective Table/Virtual; compare supported React Router upgrade vs TanStack Router with typed URL spike, one router only. Incremental TS, npm retained, no broad rewrite. TECH before MU01B; versions verified at execution, no auto merge/deploy. See .plans/TECH_MODERNIZATION.md and root ARCHITECTURE.md.
