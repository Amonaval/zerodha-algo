# EquitySaar — system architecture

For verification and release blockers, see the [implementation log](.plans/DS_IMPLEMENTATION_LOG.md).

Updated 16 December 2026. **Canonical overview.** Current implementation and target are intentionally separated. Repository Amonaval/zerodha-algo; branch ds01-ds06-ui-transformation. Resolve live HEAD before changes. Product: India-first direct-equity research, daily intelligence, manual review and virtual paper ledger; no real orders, no provider redistribution without approval. Historical architecture at [7576375](https://github.com/Amonaval/zerodha-algo/blob/757637547abbd5ecb5fd925c5509c692234df31b/ARCHITECTURE.md) is reference only.

## 1. Status and technical choices

| Layer | Current | Target (planned) |
|---|---|---|
| Runtime | Node 26.15.0 CI/Docker/.nvmrc; npm 11.21.3 | Node 24.24.0 compatibility matrix; periodic supported patch updates |
| Client | React 19 / Vite / MUI 9 / React Router 8; session-scoped Query provider | Extend query migration incrementally |
| Client data | Axios, TanStack Query for Today/watchlist/portfolio, remaining component hooks, socket singleton | Typed API boundary, selective Table/Virtual |
| Server | Express 5, Socket.IO, CommonJS | Worker isolation, incremental TypeScript |
| Identity | legacy profile token or server-verified opaque account session, common gate (M1.1 source) | Common guest/verified identity controller in original UI; server-verified UUID, no legacy fallback |
| Storage | JSON profiles, optional MongoDB, snapshots | Browser-backed guest profiles; PostgreSQL account-owned profiles/RLS, shared market records, private encrypted broker vault |
| Tests | node:test, Vitest/Testing Library, Playwright isolated demo, ESLint/Oxlint, strict build | incremental typecheck, security/container/restore gates |
| Charts | existing chart libraries | retain initially; evaluate ECharts after parity |
No Next.js, TanStack Start or framework rewrite in this phase. One declarative BrowserRouter owns navigation. The broker callback replaces its current history entry and preserves other search parameters, fragment and router state. See [.plans/TECH_MODERNIZATION.md](.plans/TECH_MODERNIZATION.md).

## 2. Current runtime (source inventory)

MVP01: original App.jsx owns all original routes and guest/profile data. M1.1 source adds CommonIdentity above AppShell; /account is entry or account identity settings, not a second investment dashboard. The local dev launcher mounts only the account API/callback paths into the original Express server before its legacy middleware, exact loopback Host/Origin, no provider startup dependency. No global auth mode switch or account-based replacement dashboard. Bootstrap uses /api/account/identity; a server-verified opaque per-login scope is held in memory, while a non-secret digest/latch prevents silent local fallback and signals other tabs. The verified UUID workspace uses its existing scoped repository, independently of the legacy profile; never infer account/profile linkage. Historical isolated test harness remains for regression. Public HTTPS identity bridge and durable broker/session lifecycle are outstanding.

The separate loopback account entry has password/optional OTP/Google authentication and verified opaque sessions. A synthetic workspace fixture injects an owner-scoped repository into an explicit default-deny route boundary; candidate PostgreSQL tables with owner RLS and request-scoped REST adapter live under database/schema and backend/workspace. The real account startup defaults to no storage repository; opt-in source wiring requires explicit reviewed-schema/isolation acknowledgement and actual acceptance before use. No legacy profile auto-link, global jobs or sockets are mounted in this entry.
```mermaid
flowchart TB
  U[Browser] --> W[React Vite MUI SPA]
  W -->|REST Axios| E[Express API]
  W <-->|Socket.IO| E
  E --> L[Legacy profile auth and owner checks]
  E --> D[Today / watchlists / holdings / paper ledger]
  E --> S[Scanner / radar / alerts / market services]
  D --> F[(Profile JSON and usage JSONL)]
  S --> Q[Quote coordinator and provider adapters]
  Q --> P[Market providers]
  D --> N[(Demo/live snapshots)]
  E --> B[Opt-in profile broker]
  B --> K[Zerodha API]
  B --> V[(Encrypted per-profile session files)]
  E --> M[(Optional legacy MongoDB / memory store)]
  E --> J[Scheduled snapshot / backup / optional brief]
  J --> F
  J --> N
```
Development: client localhost:3000 proxies API at :5000; production Express serves built SPA on same origin. Docker persistent mount links profiles and data; do not delete them. Current singleton state, legacy names, global jobs and socket broadcasts are not multi-user safe. APP_AUTH_MODE=legacy default; supabase/unknown mode fails before legacy startup. Verified identity is mounted through the optional local account section; M1.1 source guards original UI before private route mount. The legacy API and new legacy socket handshakes reject account cookies, including malformed/expired ones. Unadapted account pages show explicit unavailable states; no legacy private data fallback. Legacy execution code exists but is not the target product; never enable real orders.

## 3. Target deployment and trust boundaries
The final UI is the original App.jsx for both guest and registered users. The historical isolated account workspace is retained for fixture regression; reuse its capabilities in original pages and retire redundant presentation only after parity. One identity/workspace contract selects browser-local guest storage or verified account-owned repositories; authenticated data must never fall back to legacy profile files. Local legacy migration is explicit and separately authorized. Guest broker consent requires a server-side temporary session; registered consent binds to verified subject; only approved Zerodha app-wide credentials, no Groww. Full workspace export excludes credentials. The diagram below is the registered backend path, not a separate UI.
```mermaid
flowchart TB
  subgraph Browser
    UI[React + MUI + Vite]
    R[Router and validated URL state]
    T[TanStack Query / selected Table and Virtual]
    UI --> R
    UI --> T
  end
  subgraph Application["Application host — same origin"]
    H[Express 5 API and static assets]
    I[Verified UUID + authorization + validation]
    A[User application services]
    S[Shared intelligence services]
    W[Job worker / lease / quota]
    H --> I --> A
    I --> S
    W --> S
  end
  UI -->|PKCE sign-in and recovery| AUTH[Supabase Auth]
  T -->|Bearer JWT over HTTPS| H
  I -->|Verify user and session policy| AUTH
  A -->|Request-scoped user JWT| DB[(PostgreSQL user rows + RLS)]
  A --> BV[Private broker adapter]
  BV --> VAULT[(Encrypted session vault)]
  BV --> K[Approved Zerodha app]
  S --> SH[(Shared licensed market observations)]
  W --> SH
  S --> P[Approved market-data providers]
```
Target logical boundaries, not mandatory separate deployables. Start single host, separate process roles only when measured load requires. No per-user environment config; app-level secrets stay server-side; frontend gets publishable key only. Admin authorization verified server-side against protected membership. No privileged service-role client for ordinary user CRUD. Default deny unknown/unclassified routes, job scopes and socket subscriptions.

## 4. Frontend layers and cache ownership
```mermaid
flowchart LR
  Page[Route / feature screen] --> UI[Design system and components]
  Page --> Hooks[Feature query and mutation hooks]
  Hooks --> Query[Session-scoped QueryClient]
  Query --> API[Typed API client]
  API --> Server[Express authorization and domain services]
  Socket[Scoped socket events] --> Hooks
  URL[Validated URL filters] --> Page
```
Keep server state in Query, navigation/filter state in URL where useful, transient interaction in React state. No broad global store by default. Query keys include subject, data mode, feature and normalized parameters. On sign-out/account/mode switch: cancel outstanding requests, clear/remove private query cache, reset socket and feature state, prevent late-response population. Never persist private queries to localStorage or cache private API responses in a service worker. Public cache keys include provider/source, interval, instrument, freshness, entitlement and mode as relevant. Only explicit approved common observations may be shared. Conservative freshness, bounded retries, no re-fetch storm. Server is authoritative; financial writes not optimistically committed without reconciliation.

## 5. Sign-in and private request (target)
```mermaid
sequenceDiagram
  actor User
  participant UI as Browser
  participant Auth as Supabase Auth
  participant API as Express
  participant DB as PostgreSQL RLS
  User->>UI: Google or email sign-in
  UI->>Auth: PKCE / verified email
  Auth-->>UI: Session
  UI->>API: Request with Bearer access token
  API->>Auth: Verify token via trusted project
  Auth-->>API: Verified account
  API->>API: Derive UUID; enforce route and role
  API->>DB: Request-scoped user JWT, owner policy
  DB-->>API: Only permitted rows
  API-->>UI: Private no-store response
```
Reject invalid/expired/wrong-project/anonymous/unconfirmed users, conflicting legacy headers, request-supplied ownership, admin spoofing and cross-origin token leakage. Sensitive operations need session freshness/revocation policy. Registration gate independent of provider. Callback, recovery and sign-out must not auto-link legacy names.

## 6. Broker integration (target; external approval required)
```mermaid
sequenceDiagram
  actor User
  participant UI
  participant API
  participant Broker as Approved Zerodha
  participant Vault as Private encrypted store
  User->>UI: Connect portfolio
  UI->>API: Verified subject, request connection
  API->>API: Create bounded one-use intent
  API-->>UI: Provider authorization URL
  UI->>Broker: User consents
  Broker->>API: Callback
  API->>API: Validate state, intent, subject and expiry
  API->>Broker: Exchange server-side
  API->>Vault: Encrypt session for owner UUID
  API-->>UI: Safe status only
  UI->>API: Request own holdings
  API->>Broker: Read-only application operation
  API-->>UI: Authorized holdings
```
No provider secrets or raw tokens in logs/client. Provider permission and data licensing must be independently confirmed; a read-only app is not proof the upstream token itself is read-only. Manual/CSV import remains fully usable without broker. No real orders.

## 7. Data model and migration (conceptual, not schema)
```mermaid
erDiagram
  ACCOUNT ||--o{ WATCHLIST : owns
  WATCHLIST ||--o{ WATCHLIST_ITEM : contains
  ACCOUNT ||--o{ HOLDING : owns
  ACCOUNT ||--o{ PAPER_TRADE : owns
  ACCOUNT ||--o{ REVIEW_EVENT : records
  ACCOUNT ||--o{ IMPORT_BATCH : owns
  ACCOUNT ||--o{ BROKER_SESSION : private
  INSTRUMENT ||--o{ OBSERVATION : shared
```
Owner UUID on private rows, explicit mode and source/as-of where meaningful, uniqueness and integrity constraints. Broker secrets, admin roles, migration claims and internal jobs in private schema with restricted privileges. No fabricated rows or dates. Financial precision and cash/position reconciliation; immutable source provenance.
```mermaid
flowchart LR
  A[Offline read-only source copy] --> B[Manifest counts and SHA-256]
  B --> C[Verified ownership mapping and consent]
  C --> D[Dry run and quarantine conflicts]
  D --> E{Explicit approval and digest}
  E -->|Approved| F[Transactional import per owner]
  F --> G[Counts hashes financial reconciliation]
  G --> H{Acceptance passes}
  H -->|Yes| I[Controlled cutover]
  H -->|No| J[Stop and recover]
  E -->|No| J
```
No dual writes initially. Preserve source/backups, replay idempotency, no silent dedup, no auto-link by name/email. After target writes, rollback requires freeze and reconciliation; never discard new activity. Detailed [.plans/MU00_ARCHITECTURE.md](.plans/MU00_ARCHITECTURE.md).

## 8. Market intelligence loop and reliability
```mermaid
flowchart LR
  A[Approved providers] --> B[Budgeted quote and ingest coordinator]
  B --> C[Normalize source timestamp and mode]
  C --> D[Shared snapshot and evidence]
  D --> E[Per-user watchlist and holdings filter]
  E --> F[Today / Why / Discover]
  F --> G[Explicit review event]
  G --> H[Privacy-safe aggregate usage]
```
Never call missing coverage a quiet market. Distinguish demo, live, delayed, stale, unavailable. Use approved trading calendar/IST and provenance. Limit quote budget per provider, backoff, jitter, bounded concurrency, health metrics. Job lease/idempotency per task/subject/session; authenticated socket rooms, expiry/disconnect and subscription quotas. Do not share private broker-derived data.

## 9. Module map, boundaries and verification
Current route inventory, including unsupported legacy global endpoints, is in [MU00](.plans/MU00_ARCHITECTURE.md); [module index](.engineering/MODULE_INDEX.md) maps existing code. App.jsx currently lazy-loads Today, My Stocks, Dashboard, Filter, Strategies, Settings, Trades, Radar, Scanner, Heatmap, Alerts, Journal, Backtest, Opportunities, Portfolio, Attribution and dev-only design-system. Preserve deep links and navigation. See [developer guide](DEVELOPER_GUIDE.md), [API contract](API_REFERENCE.md), [security and reliability](docs/SECURITY_AND_RELIABILITY.md), [modernization](.plans/TECH_MODERNIZATION.md), [master roadmap](.plans/MASTER_ROADMAP.md). Mermaid diagrams are source-controlled design diagrams; not runtime proof.

## MU05A broker boundary
The verified account workspace exposes only broker approval status by default. The synthetic browser fixture injects a separate bounded session-bound broker preview; one-use callback and synthetic holdings are isolated by verified subject and per-login view. The real Kite protocol adapter is not mounted. A private encrypted vault, durable callback intents, approved provider app and real recovery/revocation remain separate gates. See [broker design and setup](docs/BROKER_MULTI_USER.md).
