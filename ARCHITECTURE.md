# Architecture — ownership constitution
Target, not a claim of implemented parity. One React/Vite/MUI SPA + Express backend; Supabase auth/private storage, not a separate market engine.

```text
Yahoo / approved feeds / optional broker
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
- Optional official Zerodha consent, guest temporary server session or verified subject, server-only secrets, read-only reconciliation; no real orders/Groww.
- Current gap: scopedResearch browser omits market, account supplied-EOD preview is separate, App and screens fork by identity. M3R corrects this, preserving both implementations' useful functionality.

Change boundaries only with explicit approval and evidence. [Code map](codebase.md).
