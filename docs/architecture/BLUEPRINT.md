# EquitySaar — Architecture blueprint (reviewed target)
17 December 2026 | Source baseline `c5c44a3` | Founder-reviewed direction; implementation and release gates remain open.

## 01 / SYSTEM CONTEXT — EquitySaar: one product, one intelligence core
Reviewed architecture reference • 17 December 2026 • Based on branch ds01-ds06-ui-transformation at c5c44a3.

> The workspace is the unit of private ownership. Identity selects a storage adapter; broker consent selects a separate, optional data entitlement. Neither selects a different product.

**One SPA, two data planes**
```mermaid
flowchart TD
 U[All four identities] --> SPA[One React SPA / shared screens]
 SPA --> I[Identity and workspace boundary]
 I --> A[Private adapter]
 A --> F[Legacy server files]
 A --> B[Browser IndexedDB]
 A --> S[Supabase Postgres + RLS]
 SPA --> M[Common market API]
 M --> C[Shared cache and intelligence]
 P[Approved market providers] --> C
 K[Optional broker / entitled owner] --> G[Server broker adapter]
 G -->|Authorized snapshot and stream| SPA
 SPA -->|Explicit reconciliation confirmation| A
```

### Design constitution

- Keep the existing React/Vite/MUI SPA, Express backend, React Router and TanStack Query. Start as a modular monolith; boxes denote logical responsibilities, not independently deployed services.
- Reuse existing acquisition, snapshot, evidence, market-state, research and portfolio logic. Shared market observations are not user data; personalized projections are never globally cached.
- Every workspace gets the same product capabilities with the same input/output semantics. Missing feed, permissions or storage configuration are explicit availability states, not an excuse for a second implementation.

Status: this is a target for review, not an implementation or deployment declaration. The existing source still forks Today, Portfolio and market preview by identity. M3R must close that gap; future proposals are not additional M3R scope.


## 02 / PERSONAS & ACCESS — Four identities, two independent choices
A person can use EquitySaar without opening a broker account or registering with EquitySaar.

**Identity selection is independent of broker connection**
```mermaid
flowchart TD
 E[Open EquitySaar] --> Q{Choose workspace}
 Q --> LG[Legacy guest]
 Q --> LN[Legacy named]
 Q --> BP[Browser profile]
 Q --> SA[Verified Supabase]
 LG --> UI[Same product screens]
 LN --> UI
 BP --> UI
 SA --> UI
 UI --> K{Optional broker consent?}
 K -->|No| M[Manual / CSV and approved EOD]
 K -->|Yes, entitled| L[Owner-scoped holdings and live data]
 BP -->|Explicit export and import| SA
```

| Identity / persona | Authoritative owner | Typical use and limits |
| --- | --- | --- |
| Legacy guest | Server-issued guest profile credential | Explore without registration; private server files, isolated demo/live. Not an anonymous shared workspace. |
| Legacy named | Server-validated profile credential | Existing local/self-hosted users; preserve existing files and authentication. No automatic linking by name. |
| Browser profile | Browser-local profile UUID | Privacy-first local workspace; no cloud account needed. Device/origin bound; no automatic cross-device sync. |
| Verified account | Verified Supabase user subject | Cross-device workspace when schema/storage is configured; server session and owner policies; no broker required. |

Broker connected/disconnected, demo/real, and EOD/live are orthogonal dimensions. Broker consent does not change workspace ownership or implicitly transfer any data. A browser-only profile needs a short-lived server-owned consent/session capability before any approved broker connection; its private workspace remains local. No identity conversion is required to research stocks.

> Recommended public default after approval: browser local-first or verified account. Keep legacy modes for existing users; do not delete or migrate them automatically.


## 03 / DATA OWNERSHIP — Where each piece of data lives
Same logical records, different authoritative storage. No mandatory cloud writes for browser profiles.

| Data / ownership | Legacy guest & named | Browser profile | Verified account |
| --- | --- | --- | --- |
| Watchlist, manual holdings, quantities/cost | Mode-aware server profile files | IndexedDB profile record | es_watchlist, es_holdings |
| Preferences, paper trades | Existing files; extend parity where missing | IndexedDB | es_profile_preferences, es_paper_trades |
| Virtual portfolios, saved rules | Existing/extend profile adapter | IndexedDB | es_virtual_portfolios, es_saved_rules |
| Thesis, research notes, review journal | Future: same private adapter | Future: IndexedDB | Future: owner-scoped tables |
| Broker holdings / positions | Private broker session; explicit import to profile | Temporary server session; explicit import to IndexedDB | Private broker session; explicit import to Postgres |
| Session / credential | Legacy profile token; current browser storage risk | Selected UUID only in localStorage; no broker token | Server session cookie; broker secrets server-only |
| Backup / export | Portable export; server volume backup | Portable JSON download; optional Excel report | Portable export; DB backups per plan |

### Storage policy

- IndexedDB is the working database for browser users. localStorage is for small non-sensitive preferences and selection, not the investment ledger. Browser storage may be cleared or evicted; request persistence where appropriate and encourage backups.
- Supabase Postgres is the working database for verified users, not Supabase Storage buckets. Existing candidate schema has seven owner-scoped tables (including import receipts); actual cloud rollout is unverified.
- Excel/CSV are interchange/report formats, not live databases. Versioned portable JSON is the proposed complete workspace recovery contract; current browser export covers watchlist, holdings, preferences, paper, virtual portfolios and rules. Full thesis/lot/history support is future.

Do not treat a future thesis, dated-lot ledger, attachment store or XLSX round trip as already shipped. Source parity must be measured feature by feature.


## 04 / COMPONENT & DATA FLOW — One business model, thin private adapters
Private writes never enter generic market caches. The UI composes the same data regardless of storage.

**Private write and market read stay separate**
```mermaid
flowchart TD
 UI[Shared screen] --> P[Private adapter: read / write]
 P --> DB[(One authoritative workspace)]
 UI -->|instrument IDs only, deliberate| A[Market API]
 A --> C[Shared snapshot]
 DB --> J[Deterministic personal projection]
 C --> J
 J --> UI
```

### Common private contract (conceptual, not a new framework)

Workspace context: identity kind, trusted owner/session key, mode, capabilities. Reuse existing read/write seams for holdings, watchlist, preferences, virtual portfolios, paper trades, rules and transfer; add methods only when a real shared screen requires them.

- Write example: Add INFY to My Stocks → validate symbol → selected adapter writes with owner/revision checks → confirm result → invalidate only relevant private queries → render same row and Why? evidence.
- Read example: Portfolio loads owned holdings and a dated approved market snapshot; deterministic analytics combine both. For local-only mode, prefer local personal projection using the same math contract; never silently upload holdings, cost, thesis or paper ledger. Instrument lookup requests may reveal interest; disclose and minimize them.
- Keep source, session date, freshness, coverage, currency, calculation version and mode with observations. Missing marks remain unknown; exact quantities/costs, realized vs unrealized, cashflows and independent financial fixtures are essential.

> Canonical owner key is derived from server authority, not a client-provided user ID. For browser records, local UUID isolation is convenience, not a security barrier against another person using the same browser or XSS.


## 05 / SHARED INTELLIGENCE — Fetch once, calculate once, reuse everywhere
Only approved generic observations enter a shared cache. Private or entitlement-restricted broker observations remain scoped.

**Shared acquisition and cache lifecycle**
```mermaid
flowchart TD
 R[Approved market query] --> P[Rights + budget + universe]
 P --> Q{Fresh key?}
 Q -->|Yes| H[Return snapshot]
 Q -->|No| I{Refresh in flight?}
 I -->|Yes| J[Join existing promise]
 I -->|No| F[One bounded upstream call]
 F --> V[Validate, normalize, derive]
 V --> H
 F -->|Failure| S[Last good stale / unavailable + backoff]
 J --> H
```

### Acquisition and cache contract

- Reuse free-market-data, snapshot, evidence, market-state, morning brief, opportunity, scanner and heatmap services. Reconcile market-preview into the same model; supplied fixtures can remain a source adapter.
- Key: canonical instrument / exchange + dataset + source + entitlement scope + demo/real + trading session / interval + schema/calculation version. Generic keys never contain a personal workspace identifier; restricted data stays in a separate namespace.
- Initial approved universe ≤500, explicit refresh budget, bounded concurrency, in-flight coalescing, TTL aligned to data type/calendar, negative/failure backoff and last-good snapshots. No per-user or per-widget polling storms.
- Serve generic universe and snapshots through existing Express APIs. Shared scanner and sector calculation once per snapshot; private watchlist intersection, portfolio weighting and rules after retrieval. No direct UI market-provider calls.

Fresh hit = zero upstream requests; overlapping misses = one refresh per key; failure = labelled stale data or unavailable, never invented zero or a silent fallback to a different provider. Start in-process/single instance; shared durable cache only if measured scale requires it and rights permit persistence.


## 06 / BROKER & REAL-TIME — Optional Zerodha, secure live stream
Future design, subject to explicit broker/exchange approval. No real orders; no Groww connector in current scope.

**Broker connection: REST control plane + streaming data plane**
```mermaid
flowchart TD
 UI[React SPA] -->|start / status| API[Express / session authority]
 API -->|redirect| K[Official Kite consent]
 K -->|callback request token| API
 API --> V[Server-only credential vault]
 API -->|REST snapshot| R[Kite holdings / positions]
 R --> X[Reconciliation preview]
 X --> UI
 V --> T[Owner-scoped ticker manager]
 W[Kite WebSocket] --> T
 T --> G[Entitlement / subscription gateway]
 G -->|Socket.IO WSS| UI
```

### Connect and reconcile

- User requests connection → server creates one-time consent state bound to owner/session/expiry → official Kite login → registered callback → server exchanges token and verifies broker identity → scoped encrypted credential/session storage → return to canonical SPA.
- Fetch owned holdings/positions via REST. Normalize instrument identity (exchange + ISIN where appropriate), settlement/T1, pledge, cost and quantities. Show discrepancies and confirm import; never silently overwrite manual holdings or merge paper and real positions.

### Live transport

- Use existing KiteTicker / ticker service and Socket.IO transport where safe. Browser subscribes to authorized instruments via app WebSocket, not Kite directly. Server manages subscription reference counts, caps, entitlement, reconnect and owner-specific events.
- REST provides initial snapshot and recovery; stream provides deltas. Include source, event time, receive time, connection generation and sequence where available; reject old events, throttle rendering and re-snapshot on gaps. Disconnected/expired shows stale last known price, not live.
- No broker token or API secret in frontend, logs, URLs retained by app, export or public cache. On revoke/logout terminate subscriptions and private sockets; refresh/reconnect only when authorized.

> Important: Kite data is not a public redistribution feed. Verify written permission for the intended display/processing. A connected user does not grant guests or other users rights. Use a separately licensed source for shared data; keep restricted live quotes and private order events owner/entitlement scoped.


## 07 / PORTABILITY & SECURITY — Backup, transfer and trust boundaries
Export is not synchronization. Account logout must not delete a workspace.

**Portable backup and deliberate migration**
```mermaid
flowchart TD
 S[Source workspace] --> E[Versioned portable backup]
 E --> F[User-owned file]
 E --> P[Validate and preview]
 F --> P
 P --> C{Confirm destination and conflicts?}
 C -->|Cancel| N[No change]
 C -->|Confirm| T[Atomic target write + receipt]
 T --> V[Verify / reconcile]
 S -->|Retained unchanged| Z[Source remains recoverable]
```

### Recovery and transfer rules

- Current browser portable format is versioned JSON (v1–v4). Extend only with validated, reversible schema migration; a complete backup needs supported records and metadata, not transient quote/cache state. Encryption for portable backup is recommended, not claimed implemented.
- CSV holdings import/export remains a narrow exchange format; optional XLSX multi-sheet report later. Explicit preview of errors, counts, duplicate symbols, costs and revision conflicts. Spreadsheet formulas are untrusted; exports must prevent formula injection.
- Transfer browser → account only on explicit confirmation. Atomic destination write, idempotent receipt, concurrent CRUD conflict checks, source untouched. Restore test in disposable workspace. Account infrastructure backup and user file export solve different problems.

### Security and lifecycle

- Supabase: verify real subject, RLS owner predicates for SELECT/INSERT/UPDATE/DELETE, both USING/WITH CHECK, least privilege and no service-role credential in browser. Legacy file routes use validated profile and path; prevent traversal and cross-profile access.
- On identity/mode switch: stop writes, abort old requests, cancel and clear private query scope, close old sockets, rotate generation, re-resolve identity, mount new scope and navigate with React Router. Cross-tab/focus/expiry recheck; stale responses cannot populate new UI. External login/broker redirects are exceptions.
- Use TLS, secure HttpOnly SameSite cookies where applicable, CSRF defenses, CSP, sanitized logging and rate limits. Browser-local data is vulnerable to browser clearing/shared-device access. No silent fallback to another owner; deny safely.


## 08 / DELIVERY & VERIFICATION — Build the smallest complete architecture
One bounded M3R batch, followed by the already-defined approval gates.

| Stage | Delivery / proof |
| --- | --- |
| M3R — now | One SPA, parity for supported capabilities, common intelligence/cache, private adapter isolation, safe SPA transitions. Golden four-mode and A/B scenarios; same inputs produce same observations/financial results. |
| M4.1A — frozen | Approved staging schema delta, transfer/concurrency, durable A/B persistence, backup/restore, consent and reconciliation. |
| M4.1B — frozen | Approved provider rights/calendar/budget, adjusted price history, comparable benchmark/cashflows, security/privacy and performance measurements. |
| M4.2 / M5 — conditional | Approved pilot then one evidence-backed feature. Thesis and richer Excel backup are candidates, not commitments. Live multi-user broker activation requires separate approval. |

### Deployment and operations

Initially: one React static build + Express process behind TLS, persistent legacy volume where needed, existing Supabase Auth/Postgres only for opted-in accounts, in-process approved market cache, optional owner-scoped broker connection. Separate demo from real; no Redis, queue, microservices or new vendor by default. If horizontal scaling becomes necessary, revisit shared cache, socket routing, durable session binding and job leadership together.

### Acceptance evidence

- Four identities + A/B with same seeded inputs; same rendered Today, Why?, portfolio, scanner, filters, heatmap and supported radar. Preserve private tools; explicitly test unknown/stale/partial data.
- Count upstream calls, no UI direct provider requests, no internal document reload, no data leakage or old-event rendering after logout. Finance fixtures; restore/transfer round trip and denied cross-owner requests.
- Track coverage, cache hits, upstream requests, latency, reconnects and failures without holdings or secrets. Existing targets: cached Today p95 <500 ms; dashboard <2 s, not measured. Local tests/build/browser first; one relevant milestone CI; founder acceptance separate.

> Review decisions: confirm local-first default, portable JSON vs optional Excel, broker live entitlement policy, and phased retention of legacy modes. No new scope, schema, deployment, or broker activation authorized by this draft.


## 09 / EVIDENCE & OPEN ITEMS — What is verified vs proposed
Repository source inspection and external reference checks; not a runtime test.

| Observed in source | Still unverified / proposed |
| --- | --- |
| browserWorkspace.js: IndexedDB + selected profile in localStorage; versioned JSON format. | Actual restore, full parity and future encrypted backup / Excel workbook. |
| profile-paths.js: demo-aware server files. activeProfile.js: legacy profile token. | Complete cross-identity parity; improved credential lifecycle. |
| M2_ROLLOUT.md: seven candidate RLS tables; workspace/routes.js: scoped APIs. | Actual project definitions, deployment, multi-device persistence and conflict gates. |
| socket.service.js: Socket.IO client; server.js: existing ticker; profile-broker.service.js: isolated encrypted session store. | Owner-safe live gateway for all eligible modes, provider approvals and durable account consent. |
| App.jsx / scopedResearch.js / market-preview: identity forks and separate preview. | M3R shared screens, source/cache reconciliation and no-reload behavior. |

### References

Repository (pinned baseline): [c5c44a3](https://github.com/Amonaval/zerodha-algo/tree/c5c44a3d3e2a4844adad65cb9f5d3cfceebf6879) — AGENTS.md, ARCHITECTURE.md, MISSIONS.md, codebase.md, RULES.md, docs/BROKER_MULTI_USER.md, database/schema/M2_ROLLOUT.md, and named source files above.

External primary references: [Kite login/token exchange](https://kite.trade/docs/connect/v3/user/) · [Kite WebSocket](https://kite.trade/docs/connect/v3/websocket/) · [Kite terms](https://kite.trade/terms/) · [Zerodha data-use FAQ](https://support.zerodha.com/category/trading-and-markets/general-kite/kite-api/articles/can-i-use-historical-and-live-data-taken-from-kite-connect-api-on-other-platforms).

[Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Supabase backups](https://supabase.com/docs/guides/platform/backups) · [MDN browser storage and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). The Supabase changelog endpoint was inaccessible during research; no implementation or version-specific change is proposed.

> This is a conditional visual reference. [ARCHITECTURE.md](../../ARCHITECTURE.md) owns durable boundaries and [MISSIONS.md](../../MISSIONS.md) owns scope and acceptance. The original nine-page PDF remains a review snapshot; no cloud or runtime change follows from this document.

## 10 / SECOND REVIEW — Explicit boundaries, not additional missions

- Preserve both sides of M3R parity: legacy Why?, research, Today/Portfolio/scanner/filter/heatmap/radar and existing routes; newer daily pulse, CSV, virtual portfolios, preferences, paper trades, saved rules and transfer. Same inputs and same permitted snapshot must render equivalent results. Differences in real feed rights, depth or configured storage are explicit states, not identity-specific product forks.
- A workspace has exactly one authoritative private store at a time. A browser profile UUID is not a credential. Legacy guest and named profiles require server-issued/validated credentials and owner-isolated storage; verified accounts use trusted subject and RLS. Demo/real is an independent data boundary.
- Keep manual holdings and broker snapshots separate until an explicitly confirmed reconciliation. Broker snapshots have provenance and timestamp; transient marks are not cost basis. Do not conflate quantities, dated transactions, paper trades, real positions or future thesis records.
- Local-only financial projections must not transmit private holdings, quantities, costs, notes or ledgers implicitly. Use the same tested deterministic calculation contract for local and server-side projections; symbol lookups may reveal interest and must be disclosed/minimized. No private or entitlement-restricted payload in a generic cache.
- An authorized app socket is separate from the upstream broker connection. Authenticate handshake, validate each subscription and its instrument entitlement, bind to owner/session/generation, cap subscriptions, stop fan-out on logout, expiry, revocation or identity switch. Never use a client-supplied room name or owner ID as authority. Reconnect by fresh authorization and snapshot; mark gaps/stale ticks and reject old generations. Retain only permitted data, with bounded memory and agreed retention.
- For storage/export, define format version, revision checks, conflict preview, idempotent confirmation, restore validation and no secrets. Account backup retention and recovery depend on actual configured plan. Browser backups remain user-controlled. Excel/CSV remain exchange/report formats; no automatic dual-writing or cloud sync.
- Do not interpret this review as permission for new schema, provider calls, live broker entitlement, new dependencies, Redis, deployment, thesis or XLSX implementation. M3R remains bounded by MISSIONS; all later gates remain frozen.

**Identity transition — secure SPA lifecycle**
```mermaid
sequenceDiagram
 participant U as User or cross-tab event
 participant A as SPA identity authority
 participant Q as Private query scope
 participant S as App socket gateway
 participant B as Trusted session authority
 U->>A: Sign out / switch / expiry
 A->>Q: Block writes; abort and clear old scope
 A->>S: Unsubscribe and close old connection
 A->>A: Advance generation; hide old private views
 A->>B: Revoke or resolve identity as applicable
 B-->>A: Verified new scope or signed-out state
 A->>A: Mount new scope and navigate internally
 Note over Q,S: Reject late responses and events from old generation
```

**Private ownership — conceptual model (not a database migration)**
```mermaid
flowchart TD
 O[Trusted identity / local UUID] --> W[One workspace plus demo or real mode]
 W --> H[Manual holdings and watchlist]
 W --> P[Preferences, paper, virtual and rules]
 W --> N[Thesis and dated ledger - future]
 W --> T[Portable backup and transfer]
 O --> K[Optional scoped broker consent]
 K --> R[Broker positions snapshot]
 R --> C[Reconciliation preview and confirmation]
 C --> H
 M[Approved shared market observations] --> X[Deterministic personal projection]
 H --> X
 P --> X
 X --> U[Same portfolio and research screens]
```

These two diagrams complement the six original diagrams. The PDF snapshot predates this second-review addendum. The authoritative M3R acceptance remains in MISSIONS.md.
