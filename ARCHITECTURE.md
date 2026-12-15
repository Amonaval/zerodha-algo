# EquitySaar — system architecture

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.
Updated 15 December 2026. **Canonical overview.** Current implementation and target are intentionally separated. Repository Amonaval/zerodha-algo; branch ds01-ds06-ui-transformation. Resolve live HEAD before changes. Product: India-first direct-equity research, daily intelligence, manual review and virtual paper ledger; no real orders, no provider redistribution without approval. Historical architecture at [7576375](https://github.com/Amonaval/zerodha-algo/blob/757637547abbd5ecb5fd925c5509c692234df31b/ARCHITECTURE.md) is reference only.

## 1. Status and technical choices
Verified baseline 7576375: GitHub Actions [49554165652](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165652), Node 22.23.5/npm 10.9.9, both npm ci, syntax, backend 21/21, frontend 4/4 (2 suites), strict CRA build passed. [Audit 49554165775](https://github.com/Amonaval/zerodha-algo/actions/runs/49554165775): root full 21 (4 critical,10 high), prod 19 (3 critical,9 high); client full 97 (4 critical,36 high), prod 6 (0 critical,3 high). No browser, app-startup, host, live broker or hosted isolation acceptance (see TECH01 for container artifact evidence).
| Layer | Current | Target (planned) |
|---|---|---|
| Runtime | Node 26.15.0 CI/Docker/.nvmrc; npm 11.21.3 | Node 24.24.0 compatibility matrix; periodic supported patch updates |
| Client | React 18 / CRA 5 / MUI 5 / React Router 6 | Vite, supported React 19 and MUI major, compatible supported router |
| Client data | Axios, component hooks, socket singleton | TanStack Query + typed API boundary; selective Table/Virtual |
| Server | Express 4, Socket.IO, CommonJS | Express 5, bounded requests/jobs, incremental TypeScript |
| Identity | legacy profile token, owner header; MU01A unmounted verified identity | Supabase Auth verified UUID, isolated hosted entry point, no legacy fallback |
| Storage | JSON profiles, optional MongoDB, snapshots | PostgreSQL, user-scoped repositories/RLS, shared market records, private encrypted broker vault |
| Tests | node:test, CRA Jest, strict build | retain backend tests; Vitest, Testing Library, Playwright, security/container/restore gates |
| Charts | existing chart libraries | retain initially; evaluate ECharts after parity |
No Next.js, TanStack Start or framework rewrite in this phase. TanStack Router vs staged React Router upgrade is a timeboxed TECH04 decision; never run both for the same application. Versions are targets, not installed assertions. See [.plans/TECH_MODERNIZATION.md](.plans/TECH_MODERNIZATION.md).

## 2. Current runtime (source inventory)
```mermaid
flowchart TB
  U[Browser] --> W[React CRA MUI SPA]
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
Development: client localhost:3000 proxies API at :5000; production Express serves built SPA on same origin. Docker persistent mount links profiles and data; do not delete them. Current singleton state, legacy names, global jobs and socket broadcasts are not multi-user safe. APP_AUTH_MODE=legacy default; supabase/unknown mode fails before legacy startup. New verified-identity middleware is not mounted. Legacy execution code exists but is not the target product; never enable real orders.

## 3. Target deployment and trust boundaries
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
Current route inventory, including unsupported legacy global endpoints, is in [MU00](.plans/MU00_ARCHITECTURE.md); [module index](.engineering/MODULE_INDEX.md) maps existing code. App.js currently lazy-loads Today, My Stocks, Dashboard, Filter, Strategies, Settings, Trades, Radar, Scanner, Heatmap, Alerts, Journal, Backtest, Opportunities, Portfolio, Attribution and dev-only design-system. Preserve deep links and navigation. See [developer guide](DEVELOPER_GUIDE.md), [API contract](API_REFERENCE.md), [security and reliability](docs/SECURITY_AND_RELIABILITY.md), [modernization](.plans/TECH_MODERNIZATION.md), [master roadmap](.plans/MASTER_ROADMAP.md). Mermaid diagrams are source-controlled design diagrams; not runtime proof.
