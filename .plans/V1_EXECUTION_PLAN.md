# Algo-X V1 — Detailed Execution Plan

*Created 2026-12-01. Source direction: `PRODUCT_EXECUTION_HANDOVER.md`. Principle: maximum user-visible value, minimum code churn. Pause after V1; next mission is driven by observed user behaviour.*

## 0. Goal and success criteria

Make the existing Algo-X a daily stock-intelligence experience that 20–50 real Indian equity investors can use without hand-holding for a 30-day validation.

Success (in order): voluntary repeat usage → "saves me time" / "would have missed this" → trust (they understand why something surfaced) → habit → willingness to pay ₹199/month. Not features, screens, or registered-user counts.

Out of scope (do not build): payments, multi-tenancy, mobile app, ML prediction, chatbot, new indicators, options, broker execution, social/gamification.

## 1. Decisions taken

| # | Decision | Choice | Rationale |
|---|----------|--------|-----------|
| D1 | User access model | Profile-per-user, name + invite code, no per-user Kite | Cheapest shareable path; Kite per tester is too heavy |
| D2 | Data layer for My Stocks | Yahoo v8 chart daily candles (`SYMBOL.NS`), pulled **once per day for the union of all watchlists**, stored as a shared snapshot | One pull serves all users; consistent numbers; no Kite key needed |
| D3 | Hosting | One always-on Node host with persistent disk (Render / Railway / Fly.io) serving Express + built React client. **Not Vercel serverless** | Backend uses in-process node-cron, Socket.io, JSON files on disk |
| D4 | Storage | Keep JSON profile files + a daily snapshot file; backup copy daily | Fine at 20–50 users; no DB migration |

## 2. Current-state findings (from inspection)

- Nav had ~18 items across 5 sections; Home `/` = `IntelligenceHome` (brief, top setups, scan summary, What Changed cards). A stale disabled "What Changed" nav item existed although the feature shipped.
- **No usable watchlist**: Mongo `Watchlist` model is skipped in demo mode; `ProfileService.getWatchlists/saveWatchlists` exist but have no routes; `profiles/amol/watchlists.json` is `{"default": []}`. Scanner universe = global `watchSymbols` or 7 mock instruments.
- `ChangeDetectionService`: global snapshot over scanner universe, categorical transitions (rsi_zone, trend_bias, macd_flip, volume_band, vwap_cross) with significance; demo mode returns 5 canned events; no "unchanged" count; not per-user.
- `MorningBriefService`: Yahoo market data + scanner hits; Telegram cron 9:00 IST Mon–Fri sends the same brief to every profile with Telegram on; no watchlist section.
- Opportunity score shown as "N/100" with Strong/Moderate/Weak labels (reads as "good stock").
- Trust: backtest has SIMULATION banner; strategy win rates labelled "(illustrative)"; Attribution labelled SYNTHETIC_DEMO. Telegram text, mock trade P&L and evidence wording not yet audited.
- Auth is Kite OAuth (single token). Only profiles `amol`, `shailja`. `Attribution.js` hardcodes `profile=amol`; client keeps no active-profile state.
- No usage tracking or feedback capture exists.

## 3. Capability map

| V1 need | Existing | Gap | Minimal change |
|---|---|---|---|
| Nav Today / My Stocks / Discover | `navSections` in `App.js` | Advanced items dominate | Regroup + collapse Advanced (**done, Step 1**) |
| Watchlist add/remove | Profile service methods, empty file | No routes/UI | Profile-file watchlist routes + My Stocks page |
| TODAY screen | 4 cards in IntelligenceHome | No "needs attention", no "N unchanged", no research block | Thin `GET /api/today` + recompose cards |
| What Changed (my stocks) | ChangeDetectionService | Global, demo canned | Run on daily snapshot, filter to watchlist, return `unchangedCount` |
| Why / evidence / freshness | EvidenceService, change `detail` | No "as of"/delay label | Freshness label on cards; reuse evidence panel |
| Research priority | OpportunityService | Wording | Copy change (**done, Step 1**) |
| Brief + Telegram | cron + sendMorningBrief | No watchlist section, no materiality gate | Per-user brief; notify only HIGH/MEDIUM |
| Trust | banners/labels | Unaudited surfaces | Grep audit + labels |
| Measurement | none | no events/feedback | `usage.jsonl` + `POST /api/events` + feedback link |
| Shareable | OAuth, 2 profiles | no sign-up | Name + invite-code sign-up, active-profile in client |

## 4. Work plan

### Step 1 — Navigation + copy (DONE, pending build check)
- `App.js`: sections → Today · My Stocks (My Stocks `soon`, Portfolio, Alerts) · Discover (Research Priority, Scanner, Order Radar, Sector Heatmap, Stock Filter) · Advanced (collapsible: Strategies, Backtest, Journal, History, Attribution, Dashboard) · Settings. Advanced auto-opens when the current path is inside it. Stale "What Changed soon" item removed.
- `OpportunityRanking.js`: page title "Research Priority" + caption "Is this worth 5 minutes of your research time? Not a buy/sell signal"; band labels High/Medium/Low priority/Minimal; "Score" → "Priority"; tab "Score Breakdown" → "Factor scores".
- `IntelligenceHome.js`: title "Today — what should you know this morning?".
- Acceptance: client builds; routes unchanged; every previous page still reachable.

### Step 2 — Watchlist + shared daily snapshot (largest new piece)
Backend:
- `GET/POST/DELETE /api/profiles/:name/watchlist` over `ProfileService` watchlist methods (single default list). Validate symbol against an NSE symbol list (static file) and cap list size (free tier e.g. 25).
- `snapshot.service.js`: collects union of all profiles' watchlist symbols (+ NIFTY context); fetches Yahoo v8 daily candles per symbol (concurrency-limited, retry, backoff); computes indicators/market state with existing `indicators.service` + `utils/market-state.js`; writes `data/snapshots/YYYY-MM-DD.json` with `asOf`, per-symbol state, evidence summary, source. Runs on cron (post-close and ~8:30 IST) and on-demand when a symbol is first added.
- Keep last good snapshot; if a pull fails, serve it with a stale `asOf`.
- Demo mode: snapshot service returns deterministic mock data for any watchlist symbol (extend `mock.service.js` per the Feature Shipping Checklist).
Frontend:
- "My Stocks" page: add/remove symbols (search), table with state, last change, freshness, "Why?" drill-down using the evidence panel. Remove `soon` flag.
- Active-profile state in client (localStorage) replacing hardcoded `amol`.
Acceptance: user adds INFY/DIXON/CDSL, sees state and freshness; two users with overlapping symbols cause one Yahoo fetch each.

### Step 3 — TODAY screen
- `GET /api/today?profile=` joins: market context (existing brief), watchlist changes from snapshot diff, top research-priority items (existing OpportunityService), counts.
- UI: Market strip → "N need attention" (each: why surfaced, what changed, evidence, as-of) → "M of your stocks — nothing material changed" → "3 research candidates — Research priority NN". Demote/remove ScanSummaryCard from primary view.
- Empty state for new user: prompt to add stocks.

### Step 4 — What Changed on watchlist
- Diff today's vs previous snapshot per symbol using the existing categorical dimensions and significance.
- Output `{ changed: [...], unchangedCount, asOf, previousAsOf }`. Materiality threshold: HIGH + MEDIUM count as "needs attention"; LOW is listed under the stock but not surfaced.
- Demo: watchlist-aware canned changes.

### Step 5 — Brief + Telegram
- Brief order: market regime → watchlist changes → meaningful events → research candidates → one-line evidence. Cap scanner hits (≤3).
- Per-profile Telegram message built from that user's watchlist; send only when something material exists (otherwise a short "nothing material changed in N stocks" line at most once per day).
- Event notifications only for HIGH/MEDIUM combinations (e.g. volume spike + relative-strength improvement); never plain price moves.

### Step 6 — Trust audit
- Grep all UI strings and Telegram/mock text for: win rate, Sharpe, profit factor, confidence, "buy", "sell", "signal", "prediction", "guaranteed".
- Each hit: real data, labelled `SIMULATION / ILLUSTRATIVE ONLY`, or hidden from primary journey. Evidence cards show source + "as of" and Yahoo's ~15-min delay where relevant.
- Add a standing footer: "Market intelligence for research. Not investment advice."

### Step 7 — Access, instrumentation, release
- Sign-up: name + invite code (env `INVITE_CODES`) creates `profiles/{name}`; no passwords (trusted-tester scope, stated risk). Rate-limit sign-ups.
- `POST /api/events` → append `profiles/{name}/usage.jsonl`: stocks_added, today_opened, why_clicked, brief_opened, telegram_linked. Daily summary script for retention (D1/D7, watchlist growth).
- In-app feedback link (form/Google Form) + the 10 post-7–14-day questions from the handover.
- Deploy: Dockerfile/start script, persistent disk mount for `profiles/` and `data/`, env config, daily disk backup, health endpoint, uptime monitor.
- Demo/first-run: new profile can load a pre-filled sample watchlist; works with `DEMO_MODE` on a market holiday.
- Docs: `docs/USER_GUIDE.md` sections for each feature; update `CLAUDE.md`, `.product/01_STATE.md`, `.product/03_NEXT_MISSION.md`, `MODULE_INDEX.md`.

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Yahoo throttles/blocks datacenter IPs | Early deploy test; retry/backoff; cache; stale-snapshot fallback with visible "as of"; keep single-pull-per-symbol design |
| Yahoo undocumented API changes | Isolate in `free-market-data.service.js`; failure degrades to last snapshot, not an error page |
| JSON-file storage corruption/loss | Atomic writes (temp + rename), daily backup, small user scale |
| Name-only sign-up impersonation | Invite codes, trusted testers, no sensitive data stored; revisit before wider release |
| Notification fatigue | Materiality gate, cap, at most one daily message |
| Indicator states on daily data differ from intraday-tuned thresholds | Review thresholds for daily candles (RSI/volume bands) before launch; keep `dataPoints` completeness check |
| Trust erosion from synthetic data | Step 6 audit; demo mode clearly badged |
| Scope creep | Stop condition: after Step 7, release and observe; no Mission 8 without observed demand |

## 6. Validation

- Existing tests/manual flows: demo mode, live mode where possible, watchlist, brief, opportunity ranking, scanner, alerts, Telegram, auth.
- New: two-user overlap snapshot test; failed-fetch fallback; empty watchlist; 25-stock watchlist load time; unchanged-count correctness against a fixed fixture.
- Manual: non-technical person completes sign-up → add stocks → read TODAY within 60 seconds, unaided.

## 7. Definition of done

Mirrors §31 of the handover: clear identity, TODAY default, add stocks, My Stocks shows what changed, items explain why, evidence + freshness visible, concise brief, Research Priority framing, unsupported claims labelled/hidden, advanced features retained, no architecture rewrite, shareable, usable by 20–50 users unaided, usage observable, feedback collectable, ready for a 30-day validation.

## 8. Estimated sequence

Step 1 (done) → Step 2 (core, ~3–4 days) → Steps 3–4 (~2–3 days) → Step 5 (~1–2 days) → Step 6 (~1 day) → Step 7 (~2–3 days). Release, observe 30 days, then decide the next mission from data.
