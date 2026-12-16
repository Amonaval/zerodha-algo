# Consolidated M2 acceptance — candidate, not a release declaration
## Schema review and rollout (approval required)
Existing source SQL order: database/schema/mu02_workspace.sql → m2_personal.sql → m2_virtual.sql → m2_guest_import.sql → m2_rules.sql. Apply only missing schema in an approved isolated/staging environment after checking migration history and exact table/function definitions. Do not rerun existing CREATE statements or drop/recreate data. Use CLI-generated migration after local verification; no service-role key in client. RLS and grants must be verified with distinct real test accounts and anonymous role. Roll back application activation, not user data; export/reconcile before rollback.
## Final user acceptance (after automated gates)
- Original / at 127.0.0.1:3000, same navigation and theme for guest/verified; no separate dashboard; email/Google callback and recovery return to original UI.
- Create two browser profiles; add/edit/remove holdings and watchlist; preferences; paper open/close and dated virtual baskets; export/import backup v4 (v3 when no rules); verify v1–v3 acceptance and invalid/oversize rejection.
- Register/sign in to a new account, select guest profile in Settings, preview counts and exact cost, cancel without writes, confirm; verify holdings, watchlist, preferences, paper history/dates, virtual observations and saved alert/strategy definitions; browser source untouched; repeat same import, no duplication. Existing account conflict is non-destructive; this candidate supports one initial transfer only, not merge or legacy-file import.
- Confirm persistence after reload, logout/login, backend restart, second browser; separate A/B accounts; invalid/replayed session and direct API calls blocked; local legacy profile unchanged.
- Verify every original route: Today, My Stocks, Portfolio, Dashboard, Filter, Strategies, Trades, Radar, Scanner, Heatmap, Alerts, Journal, Backtest, Opportunities, Attribution, Settings. Distinguish safe unavailable data from actual parity; record per-route result in M2.3. No real orders or unsolicited sends.
- Optional Zerodha: no mandatory broker, manual/CSV remain usable; guest/account consent, expiry, revoke/reconnect, ownership, callback replay, private tokens, reconcile existing manual rows and ISIN/exchange/T1/pledge. Synthetic first; real provider only after explicit approval. No Groww.
- Security, exact costs/quantities, invalid dates, capacity, revision conflicts, backup restore and original application regression all green on exact candidate HEAD. No deployment or production readiness claim.

Saved rules candidate: create/edit/pause/remove alert definitions and create/edit/remove strategy drafts in original routes; reload and switch identity; backup v4 round-trip. No automatic monitoring or execution, single instrument/condition only. Full feature parity remains open.

Backtest candidate: select owned price-above/below strategy draft, paste permitted daily OHLCV CSV (3–2,000 ordered unique dates, valid bounds), run twice with identical inputs, verify next-open fills, conservative gap/stop handling, cash/fees/slippage and final liquidation. Unsupported indicators and fractional quantities reject. No provider data or portfolio mutations. User-provided data provenance and corporate actions not independently verified; legacy full parity remains open.

## Route parity inventory (bounded capabilities, not full parity)
Source baseline 5c4cb7a: full CI green, including sector heatmap. The final batch f964ecf added offline radar review and synthetic guest consent; all three workflows passed. Guest browser and verified accounts use the same original navigation. Legacy implementations remain untouched. Approved EOD data is optional for verified accounts; browser profiles currently have no observation feed.

| Route | Scoped implementation | Outstanding parity |
|---|---|---|
| Today | Saved universe, approved observations where configured, coverage | Intraday evidence and broader market context |
| My Stocks | Manual saved stock list | Live scanner subscriptions |
| Portfolio | Holdings/cost, CSV, named virtual baskets and observations | Live marks, sector risk, broker imports |
| Trading dashboard | Manual paper ledger, realized outcomes | Live position and strategy execution |
| Stock filter | Saved-universe price/volume filter | Market-wide and technical indicators |
| Strategies | Private saved single-condition drafts | Multi-condition engine/library execution |
| Trades | Private paper records | Broker orders/history and full paper ledger parity |
| Order radar | Offline review of user-supplied depth totals for saved NSE stocks | Approved live order-book observations, momentum score and session semantics |
| Scanner | Descriptive close and volume thresholds | Intraday/technical templates |
| Sector heatmap | Optional supplied shared sector indices, equal-area change tiles | Constituents, live data, guest observation feed |
| Alerts | Private editable definitions | Monitoring, delivery, notification consent |
| Journal | Paper review/filter/export | Broader journal entries and broker history |
| Backtest | Local deterministic price draft + supplied daily OHLCV | Indicator and OOS parity, independently verified history |
| Opportunities | Descriptive research observations | Factor score, broad universe/history |
| Attribution | Realized manual paper outcomes | Benchmark and portfolio-level attribution |
| Settings | Preferences, guest transfer, paper records; registered broker preview; synthetic-only guest preview | Approved live guest consent, durable broker binding, strategy library/notifications and explicit broker import |

Sector candidate data contract: optional `sectors` array in the existing approved EOD bundle, sharing the session/previous session and source. Only allowlisted unique sector identifiers and positive bounded decimal close values; noncomparable previous closes discarded. No invented values, sector weights or constituent lists. Missing/stale data remains unavailable. Verify A/B shared sector display and absence of legacy reads; no actual source acquired.

## Consolidated schema inventory and release decision
See [schema rollout manifest](../database/schema/M2_ROLLOUT.md). The source SQL remains in its existing ordered files; do not execute a concatenation against an unknown existing project. No Supabase changes were applied. The isolated PostgreSQL suite exercises all five source files in order. A real staging inventory and approval are required before generating the actual delta.

## Final batch acceptance additions
- Guest demo: only the offline fixture injects synthetic consent. Server-issued temporary cookie, distinct guest subject, current browser selection check, one-use callback, no verified account cookie or legacy profile credentials, disconnect/expiry; no saved portfolio writes or provider calls. A second browser/profile cannot fetch a different connection. Live guest consent remains disabled; no claim of approved broker access.
- Radar: paste a same-snapshot order-book totals CSV with explicit user-supplied source/time; evaluate only saved NSE symbols, strict imbalance threshold, reject invalid/duplicate/negative rows, disclose missing depth and exclude unsaved rows. No live subscription or fabricated score.
- Required unresolved gates: dedicated transfer UI acceptance, real staging schema/restart/cross-browser verification, review concurrent CRUD versus initial transfer and direct RPC receipt semantics, provider approval and durable private broker binding, and full legacy parity gaps above. No M2 release declaration until reviewed and accepted. A bounded synthetic feature is not equivalent to production parity.

## M2 engineering checkpoint and M3 handover
The f964ecf baseline passed full application, isolated RLS, browser, dependency and image security verification. This final engineering checkpoint corrects reconciliation cache invalidation after manual holdings writes or guest transfer and is subject to exact-SHA CI. No further incremental M2 feature expansion is scheduled; the next independent research-development mission is M3.1 as defined by the roadmap. This is a bounded local/synthetic acceptance candidate, **not** a declaration of full M2 production parity or permission to release.

Release gates remain explicit: dedicated guest transfer browser acceptance (backend and isolated database coverage already exist); direct RPC receipt and concurrent ordinary CRUD review; actual Supabase staging delta and persistence verification; live broker approval, durable identity binding, import reconciliation and provider data rights; remaining feature parity in the route table. Keep these gates open and do not enable incomplete or unapproved functionality. The founder requested the final M2 iteration and no intermediate manual testing. Conduct the consolidated user acceptance only when authorized and suitable; independent M3 research foundations can proceed without claiming the open gates are resolved.

CI cadence: batch 3–4 bounded missions and push once. Target a single pinned Linux job per ordinary push; full matrix for milestone acceptance. The workflow YAML write was blocked and has not been installed. Treat reduced CI as an unresolved operational prerequisite before further routine M3 pushes, not an already-effective setting.
