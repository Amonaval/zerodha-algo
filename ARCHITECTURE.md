# Architecture — ownership constitution
Target, not a claim of implemented parity. One React/Vite/MUI SPA + Express backend; Supabase auth/private storage, not a separate market engine.

```text
Approved shared feeds (broker entitlement is separate)
  → backend acquisition + shared snapshot/cache
  → deterministic generic observations/intelligence
  → common API / private projection
  → same React screens and navigation
  ↔ private adapters: legacy files | browser | verified Supabase
```

- Generic: instrument, candles, prices, indicators, sectors, evidence, scanner/ranking. Backend fetches/derives once per instrument/dataset/source/session/version; bounded budget, dedup, last-good/freshness and backoff. No login-triggered duplicate feed; separate demo/live. No personal records in shared cache.
- Private: holdings, watchlists, cost/date, preferences, virtual/paper ledger, rules/journal, broker identity. Trusted session establishes owner; browser stays local except deliberate computation/transfer. No client owner claims or cross-scope fallback.
- Personal analytics use same deterministic logic and exact money/quantity; partial/unknown/stale distinct from zero; no cost-as-price. Keep local offline math where necessary without duplicating semantics.
- Same features across four identities; only actual data/feed entitlement may limit features. Reuse legacy research and newer scoped capabilities. Never route verified users into legacy private/global write/socket paths to restore parity.
- SPA internal routes; abort/clear private caches and sockets on identity transition. External auth/broker redirects excepted.
- Optional official Zerodha consent, guest temporary server session or verified subject, server-only secrets, read-only reconciliation; no real orders/Groww. Restricted broker data stays entitlement/owner scoped; never use one user's broker feed as a public shared feed. REST initial snapshot/recovery; authorized app Socket.IO deltas, subscription caps, generation checks and teardown. Broker snapshot remains separate from manual holdings until explicit reconciliation.
- Exchanged Kite tokens live only in server memory. The reviewed report lives in the active private browser scope. Revalidate the connection before reusing its in-memory research for up to 30 seconds. Purge derived queries on report replacement, validation failure, disconnect or identity change. Rebuild ownership from the current saved revisions and review decisions.
- Daily valuation and return correlations share `backend/utils/portfolio-model.mjs`. Index qualifying dated intervals once per holding and compare up to 60 matching intervals per pair, with at least 10 required. Insufficient history excludes a pair without removing an investment from coverage counts.
- The canonical shell reads the fixed public observations from `/api/account/observations` without credentials. Express mounts it ahead of account dispatch. Explicit, bounded symbol research is offered only for approved shared data (fixed universe), or acknowledged personal use on the exact loopback development app; only requested instrument IDs cross that boundary, never holdings costs, quantities or identity. The local scheduled projection is not public. Both paths reuse the same backend acquisition/evidence cache. Weekday 08:30 and 16:30 IST provider slots persist across restarts; cold symbols may use the current slot. Only the operator can open legacy global jobs and ticker subscriptions. Restricted broker quotes never enter the daily projection.

## Private ownership and portability
| Identity | Authoritative private store |
|---|---|
| Legacy guest / named | Server-validated profile, mode-aware files |
| Browser profile | IndexedDB per local UUID; localStorage selection/preferences only in target; no implicit upload |
| Verified account | Supabase Postgres owner rows + RLS; verified session, no client owner claim |

Watchlist, holdings/cost, paper trades, virtual portfolios, preferences and rules follow this adapter boundary. Thesis/dated-lot ledger remain future candidates. JSON is versioned portable recovery; CSV/Excel are interchange/report formats, not a second live database. Explicit transfer preview/confirmation, revision conflict handling, no secrets or source overwrite. Browser UUID is not a security credential. No automatic linking, dual writes or migration.

## Reference
[Detailed blueprint and all architecture diagrams](docs/architecture/BLUEPRINT.md) — conditional reading for system context, personas, ownership, cache, broker, backup, identity lifecycle and verification. It is a target, not proof of implementation. [MISSIONS](MISSIONS.md) governs scope and acceptance; [code map](codebase.md) maps implementation. Change boundaries only with explicit approval and evidence.
