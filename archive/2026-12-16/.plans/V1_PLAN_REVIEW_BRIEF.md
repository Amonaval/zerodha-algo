# Review Brief — Algo-X V1 Plan (for an expert LLM / Copilot reviewer)

You are reviewing a plan, not writing code. Be critical and specific. This brief is self-contained.

## Context

Algo-X is a personal-use Indian equity market-intelligence app (Node.js/Express backend, React/MUI frontend, JSON-file user profiles, Zerodha Kite Connect optional, Yahoo Finance v8 chart API for free data, Telegram delivery, node-cron). It already has: scanner, order-book radar, opportunity ranking (5-factor, explainable), evidence cards, categorical "what changed" detection, backtesting (synthetic in demo mode), paper trading, journal, attribution. It was originally an algo-trading platform; the owner is reorienting it into **"a personal stock intelligence system that watches the stocks I care about and tells me what deserves my attention, why, with evidence, and what changed."**

This is an entrepreneurial validation experiment: release to 20–50 real Indian investors, measure voluntary repeat usage, then test willingness to pay ₹199/month. Explicitly NOT building: payments, multi-tenancy, mobile, ML prediction, chatbot, new indicators, broker execution. Principle: minimal code churn, reuse existing services, no architecture rewrite, stop after V1 and observe.

Full plan: `.plans/V1_EXECUTION_PLAN.md`. Product direction: `PRODUCT_EXECUTION_HANDOVER.md`.

## Key decisions to challenge

1. **Access model:** profile-per-user created by name + invite code, no passwords, no per-user Kite.
2. **Data model:** Yahoo v8 daily candles (`SYMBOL.NS`) pulled once per day for the union of all watchlists into a shared snapshot; every user view is a filter over it. Daily snapshot diff powers "what changed".
3. **Hosting:** single always-on Node host with persistent disk (Render/Railway/Fly), serving API + built React client. Rejected Vercel serverless because of in-process cron, Socket.io, file storage.
4. **Storage:** JSON files + daily snapshot file + daily backup; no database.
5. **Materiality:** HIGH + MEDIUM categorical changes (RSI zone crossings, trend flips, MACD flip, volume spike) count as "needs attention"; LOW ones don't surface. Telegram only on material events.
6. **Positioning:** opportunity score renamed "Research Priority"; no buy/sell language; synthetic/demo numbers labelled or hidden.

## Questions for the reviewer

**Product**
- Is "N stocks need attention / M unchanged" a strong enough daily habit loop for retail Indian investors, or is something essential missing (e.g. corporate actions, results dates, promoter/bulk deals, news)? Which single addition would most raise perceived value without scope blow-up?
- Is a ₹199/month test credible for this feature set? What would you measure instead of or beyond the listed metrics (activation, first value, D1/D7 retention, watchlist growth, "Why?" clicks, Telegram reads)?
- Is a 20–50 user, 30-day validation the right size and duration?

**Data & correctness**
- Are daily-candle technical states (RSI zones, SMA20/50 trend, MACD flip, volume bands, VWAP) meaningful for a "what changed since yesterday" signal? The existing thresholds were tuned for intraday/tick data. VWAP in particular is intraday — should it be dropped from the daily view?
- Is "materially changed" well defined by categorical transitions? What false-positive/negative patterns (oscillating around a threshold, gap days, splits/bonus adjustments, holidays) will erode trust, and what hysteresis/debounce would you add?
- Yahoo's unofficial v8 endpoint: realistic risk of blocking/throttling from cloud IPs at ~200 symbols/day? What is the cheapest robust fallback (NSE bhavcopy end-of-day files, another free source)? Licensing/ToS concerns for showing this data to third-party users?
- Adjusted vs unadjusted prices for corporate actions.

**Architecture**
- Is the shared-snapshot design sound, or is there a simpler option? Concurrency/atomicity of writes, snapshot versioning, first-add latency when a user adds a symbol not in today's snapshot.
- JSON files + one persistent disk: acceptable for 20–50 users? At what point does this break, and are there cheap early warnings?
- Name + invite-code sign-up without passwords: what is the minimum safe improvement (magic link, per-profile secret token in URL/localStorage, Telegram-based login)? Privacy obligations for storing watchlists (India DPDP Act) even at this scale.

**Compliance / trust**
- Disclaimer and wording: is "Research Priority / what changed / evidence" sufficiently clear of SEBI investment-adviser and research-analyst registration territory for a free-tier tool shown to the public? What additional guardrails (disclaimer text, no ranking of "buy" candidates, data-delay labels) are needed before charging money?
- Is the demo/synthetic-data labelling approach adequate to prevent users mistaking illustrative numbers for real history?

**Plan quality**
- Is the step order right? Anything that should move earlier (e.g. deploy + Yahoo-from-cloud test) or be cut?
- What is missing from the risk table? Which estimate looks most optimistic?
- Is the stop condition ("release, observe, no Mission 8 without observed demand") adequately enforced by the plan?

## Requested output format

1. Top 5 risks ranked by likelihood × impact, each with a concrete mitigation.
2. Anything in the plan that is over-built for V1 (cut list).
3. Anything essential that is missing (add list, maximum 3 items).
4. Specific corrections to technical assumptions (Yahoo, daily-candle indicators, storage, auth).
5. A go/no-go verdict on the plan as written, with the one change that would most improve its odds.

Do not propose a large future roadmap or new feature set; the purpose is to tighten V1.
