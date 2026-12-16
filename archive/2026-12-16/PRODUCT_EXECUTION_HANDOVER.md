# ALGO-X --- EXECUTION HANDOVER: PERSONAL STOCK INTELLIGENCE PRODUCT

> **Current authority (15 Dec 2026):** [Architecture](ARCHITECTURE.md), [Developer guide](DEVELOPER_GUIDE.md), [next mission](.product/03_NEXT_MISSION.md), [modernization](.plans/TECH_MODERNIZATION.md). The sections below are historical reference; do not enable real orders, global legacy broker or use old auth/setup commands as current instructions. Current Node22/CRA/Express4 baseline; Node26/Vite/Express5 planned, not installed. No actual Supabase login yet.


## Status

**This is the new product execution direction for the existing
`algo-x-main` repository.**

This is **not** a request to build another large feature set, rewrite
the architecture, or explore dozens of product ideas.

The repository already contains substantial working functionality. The
objective now is to make the existing product **simple, compelling,
trustworthy, habit-forming and releasable to real users**, with minimal
changes.

------------------------------------------------------------------------

# 1. Executive Decision

We are changing the product's primary job.

Do **not** position Algo-X primarily as:

> "An algorithmic trading platform."

Do **not** position it as:

> "An AI stock picker."

Do **not** position it as:

> "A platform with lots of indicators, scanners and strategies."

The primary product should become:

> **A personal Indian stock intelligence system that watches the stocks
> I care about and tells me what actually deserves my attention.**

The core promise:

> **"Add the stocks you care about. Algo-X watches them and the market,
> filters the noise, and tells you what matters, why it matters, and
> what changed."**

The existing scanner, radar, strategies, paper trading, backtesting,
heatmap, alerts and related capabilities remain valuable.

They become the **underlying intelligence/advanced layer**, not the main
reason a new user opens the product.

------------------------------------------------------------------------

# 2. The Entrepreneurial Objective

This release is intentionally an entrepreneurial learning experiment.

We are NOT trying to prove that Algo-X can become a billion-dollar
company.

We are trying to prove something much more important first:

> **Can a small number of real investors voluntarily use this repeatedly
> because it genuinely saves them time and improves their awareness of
> their stocks?**

The progression we want is:

``` text
Existing working product
        ↓
Minimal product reorientation
        ↓
Release to 20–50 real investors
        ↓
Observe repeated usage
        ↓
Learn what they actually value
        ↓
Improve the core workflow
        ↓
Ask for payment
        ↓
Prove ₹199/month willingness to pay
        ↓
Prove retention
        ↓
Only then consider serious product expansion
```

Do not reverse this sequence.

------------------------------------------------------------------------

# 3. What Success Means

The first success criteria are NOT:

-   number of features
-   number of screens
-   architecture sophistication
-   number of indicators
-   number of registered users
-   social media attention
-   valuation
-   fundraising

The first success criteria are:

### Usage

Users voluntarily return to Algo-X.

### Utility

Users say:

> "This saves me time."

### Attention

Users say:

> "I would have missed this otherwise."

### Trust

Users understand where the information came from and why something was
surfaced.

### Habit

Users check the morning brief / My Stocks regularly without being
reminded by the founder.

### Payment

At least some users are willing to pay a small recurring amount.

A strong early validation signal is:

> **A user notices when Algo-X is unavailable or asks for it back.**

------------------------------------------------------------------------

# 4. The Product Job

Every screen and feature should support one of these four questions:

## 1. What matters?

What deserves my attention today?

## 2. Why?

Why did Algo-X surface this stock/event?

## 3. Evidence?

What data/evidence supports this observation?

## 4. What changed?

What materially changed in my stocks/watchlist?

If a feature does not help one of these jobs, it should not become part
of the primary user journey.

------------------------------------------------------------------------

# 5. The Core User Experience

The product should become extremely simple.

The ideal user journey is:

``` text
Sign in
  ↓
Add stocks I care about
  ↓
Open Algo-X
  ↓
See today's important things
  ↓
Understand why they matter
  ↓
Inspect my stocks
  ↓
Ignore everything that is not important
  ↓
Return tomorrow
```

The product should make the user feel:

> **"I don't need to manually check 20 different stocks every morning.
> Algo-X has already watched them for me."**

------------------------------------------------------------------------

# 6. Primary Information Architecture

Reduce the visible product complexity.

Primary navigation should conceptually become:

``` text
HOME / TODAY
MY STOCKS
DISCOVER
```

Everything else can remain available as secondary/advanced
functionality.

## TODAY

The primary daily experience.

Contains:

-   market context
-   morning brief
-   things requiring attention
-   important changes
-   research-priority opportunities
-   upcoming relevant events where already supported

## MY STOCKS

The user's personal watchlist intelligence.

Contains:

-   user's stocks
-   current state
-   material changes
-   alerts
-   evidence
-   why something matters
-   data freshness

## DISCOVER

Research-oriented functionality.

Contains:

-   Opportunity Ranking
-   Scanner
-   Radar
-   Sector intelligence
-   other existing discovery tools

Advanced trading functionality such as strategies, paper trading,
journal, backtesting and execution should remain accessible but should
not dominate the primary onboarding experience.

------------------------------------------------------------------------

# 7. The Most Important Product Screen: TODAY

The first screen should answer the user's question:

> **"What should I know this morning?"**

Conceptually:

``` text
Good Morning

Market
NIFTY / VIX / broad context

────────────────────────────

🔴 2 things need your attention

Dixon Technologies
Why it surfaced
What changed
Evidence

CDSL
Why it surfaced
What changed
Evidence

────────────────────────────

🟢 18 of your stocks — nothing material changed

────────────────────────────

👀 3 research candidates

Stock A — research priority 82
Stock B — research priority 78
Stock C — research priority 74
```

Do not overpopulate this screen.

The user should understand it in seconds.

------------------------------------------------------------------------

# 8. The "Nothing Happened" Value

This is an important product principle.

If the user tracks 25 stocks, they should not have to inspect all 25.

Algo-X should be able to say:

> **"2 changed materially. 23 did not."**

This is valuable.

The product is not only a discovery engine.

It is an **attention filter**.

The value proposition is:

> **"I don't need to spend 30--60 minutes checking everything. Algo-X
> tells me what changed."**

------------------------------------------------------------------------

# 9. MY STOCKS --- The Retention Loop

This is the most important relationship the product should create.

A user adds:

``` text
INFY
HDFCBANK
DIXON
CDSL
TRENT
...
```

Algo-X watches them.

The next morning:

> **"2 of your stocks changed materially."**

The user investigates.

The following day:

> **"Nothing important changed in 18 of your stocks."**

The user understands:

> "Algo-X is actually monitoring my stocks."

This creates recurring utility.

The product should NOT depend on the user discovering a new scanner
every day.

The user's own watchlist is the persistent reason to return.

------------------------------------------------------------------------

# 10. Opportunity Ranking --- Keep It, Reframe It

The existing Opportunity Ranking Engine is valuable.

It already scores across factors including:

-   Trend
-   Momentum / RSI
-   Volume
-   Relative Strength vs NIFTY
-   VIX regime

Each factor has an explainable reason.

Preserve this.

But change the product interpretation.

Do NOT present:

> "82/100 = good stock."

Prefer:

> **"Research Priority: 82"**

The score answers:

> **"Is this worth spending 5 minutes researching?"**

It does NOT answer:

> "Should I buy this?"

Every opportunity should explain:

``` text
Why it surfaced

Trend
Momentum
Volume
Relative strength
Market regime
```

Use plain-English reasons.

Avoid black-box AI claims.

------------------------------------------------------------------------

# 11. Evidence Is a Trust Feature

For every important surfaced item, expose:

### What happened

Short factual description.

### Why it matters

Plain-English interpretation.

### Evidence

The underlying signal/data/source.

### Data freshness

When the relevant data was updated.

### Confidence / completeness where appropriate

Do not pretend certainty when data is incomplete.

The product should feel:

> **"I can understand why Algo-X told me this."**

rather than:

> "The AI says this is important."

------------------------------------------------------------------------

# 12. No Fake Intelligence

This is a strict requirement.

Do not invent:

-   future prices
-   certainty
-   fake backtest results
-   fake win rates
-   fake AI confidence
-   unsupported causal explanations
-   unsupported financial conclusions

The repository currently has a known integrity issue:

-   demo backtesting uses synthetic OHLCV but can display
    realistic-looking metrics
-   some strategy library win rates are hardcoded

Before exposing these as evidence, either:

1.  use real historical data, or
2.  clearly label them as `SIMULATION / ILLUSTRATIVE ONLY`, or
3.  hide them from the primary product.

Never allow demo/synthetic evidence to look like real historical proof.

------------------------------------------------------------------------

# 13. Important Positioning

Use language such as:

> **Market intelligence**

> **Research priority**

> **What changed**

> **Why it matters**

> **Evidence**

> **Watchlist intelligence**

Avoid language such as:

> Guaranteed returns

> Multibagger predictor

> AI knows tomorrow's price

> Buy this stock

> Sell this stock

> Guaranteed signal

> Profit machine

The product is a decision-support and research tool, not a promise of
investment returns.

------------------------------------------------------------------------

# 14. Existing Repository --- Preserve It

The existing repository already contains substantial capabilities.

Do not rebuild them unnecessarily.

Existing capabilities include, among others:

-   real-time Kite/WebSocket market data
-   technical indicators
-   stock filtering
-   strategy engine
-   order management
-   paper trading
-   India VIX
-   order-book radar
-   scanner templates
-   scanner watch mode
-   Telegram alerts
-   sector heatmap
-   trade history
-   trade journal
-   backtesting infrastructure
-   opportunity ranking
-   browser notifications
-   demo mode
-   authentication
-   dashboard
-   profiles

These are assets.

The primary change is **product hierarchy and user experience**, not
wholesale architectural replacement.

------------------------------------------------------------------------

# 15. Minimal-Change Principle

This is critical.

Before coding:

1.  Inspect the existing implementation.
2.  Identify what already supports the new product.
3.  Reuse existing services/endpoints/components wherever practical.
4.  Hide, rename, reorder or compose existing functionality before
    creating new functionality.
5.  Make only the smallest refactors necessary.
6.  Do not rewrite working backend services merely to make the code
    "cleaner."
7.  Do not introduce a new architecture unless the current architecture
    genuinely blocks the required experience.

The desired implementation is:

> **maximum user-visible value with minimum code churn.**

------------------------------------------------------------------------

# 16. Do NOT Start Feature Exploration

Do not respond to this mission by proposing:

-   20 new features
-   50 UX ideas
-   mobile app
-   social network
-   gamification
-   options engine
-   ML prediction engine
-   chatbot
-   new indicators
-   broker execution
-   enterprise SaaS
-   payment infrastructure
-   multi-tenancy
-   huge AI architecture

Those are future questions.

The current question is:

> **Can the existing Algo-X become a compelling daily stock intelligence
> experience with minimal change?**

------------------------------------------------------------------------

# 17. First Release Scope

The release should have only these essential capabilities:

## A. Personal Stock Watchlist

User can add/remove stocks.

## B. TODAY / Morning Brief

A concise daily summary.

## C. What Changed

Highlight material changes among user's stocks.

## D. Why?

Explain why each important item surfaced.

## E. Discover

Expose existing opportunity ranking/scanner capabilities without making
them the center of the product.

## F. Delivery

Existing web experience plus Telegram where already working.

That is enough for V1.

------------------------------------------------------------------------

# 18. Morning Brief

The existing Morning Brief capability should be upgraded from a basic
scanner-result message into the primary daily intelligence experience.

Target:

> **Understand the market and your stocks in under 60 seconds.**

The brief should prefer:

1.  market regime/context
2.  important changes in user's stocks
3.  meaningful events/signals
4.  research-priority opportunities
5.  concise evidence/reason

Do not dump a list of indicators.

Do not send every scanner result.

Do not create notification fatigue.

------------------------------------------------------------------------

# 19. Notifications

Notifications should answer:

> **"Is this worth interrupting me for?"**

Only notify when there is a meaningful reason.

Good:

> "DIXON: unusual volume + relative strength improvement detected."

Bad:

> "DIXON is up 0.8%."

Notification quality matters more than notification quantity.

------------------------------------------------------------------------

# 20. First Real-User Release

After implementation, do NOT immediately optimize for public launch.

Run a small controlled validation.

Target:

**20--50 real investors.**

They should be people who actually invest in Indian equities.

Give them the product.

Tell them simply:

> "Add the stocks you care about. Algo-X watches them and tells you what
> deserves attention."

Do not give a long product tour.

Do not explain the architecture.

Observe.

------------------------------------------------------------------------

# 21. What to Measure

Instrument or manually track:

### Activation

Did the user add stocks?

### First value

Did they open TODAY and understand it?

### Repeat usage

Did they return the next day?

### Weekly retention

Did they use it multiple times per week?

### Watchlist growth

Did they add more stocks?

### Attention interaction

Did they click "Why?"

### Telegram usage

Did they actually read/use the brief?

### Qualitative signal

Did they say:

> "I would have missed this."

or:

> "I don't need this."

These are more important than vanity metrics.

------------------------------------------------------------------------

# 22. The Most Important User Questions

After 7--14 days, ask users:

1.  What do you currently use to monitor your stocks?
2.  Did Algo-X save you time?
3.  What did you discover through Algo-X that you would otherwise have
    missed?
4.  Which part do you open most?
5.  Which part is useless?
6.  Did you start checking it routinely?
7.  If Algo-X disappeared tomorrow, would you miss it?
8.  Would you pay ₹199/month?
9.  If not, what would make it worth paying for?
10. What would you trust Algo-X to monitor for you?

Do not ask:

> "Do you like the design?"

unless a concrete usability problem is observed.

------------------------------------------------------------------------

# 23. Payment Validation

Do not build a full payment/subscription system yet.

First validate willingness to pay.

After real usage:

> "I'm considering making this ₹199/month. Would you continue using it?"

Record actual answers.

Strongest signal:

> **"Yes. Tell me how I can pay."**

Do not treat:

> "₹199 is cheap."

as equivalent validation.

------------------------------------------------------------------------

# 24. Possible Long-Term Product

Only after repeated usage is proven, the product may evolve toward:

``` text
                 ALGO-X
                    │
        Personal Market Intelligence
                    │
       ┌────────────┼────────────┐
       │            │            │
   My Stocks      Discover      Market
       │            │            │
 What Changed    Research      Context
 Evidence        Priority       VIX
 Thesis          Scanner        Sectors
 Monitoring      Radar          Events
       │
       ↓
 Longitudinal Stock Intelligence
```

A possible long-term differentiator is not generic AI summarization.

It is:

> **Structured longitudinal intelligence around the companies and
> investment theses the user actually cares about.**

For example:

``` text
My original thesis
        ↓
What management said
        ↓
What actually happened
        ↓
New evidence
        ↓
What changed
        ↓
Does the original thesis still hold?
```

This is a future direction, not V1 scope.

------------------------------------------------------------------------

# 25. Potential Pricing Direction

Do not hard-code this yet.

A reasonable hypothesis to test later:

### Free

Small watchlist + basic daily intelligence.

### ₹199/month

Larger watchlist + full watchlist intelligence + alerts + Telegram.

### ₹499/month

More stocks + deeper evidence/history.

### Higher-tier investor product

Potentially substantially higher pricing if the product proves valuable
to serious investors.

The important principle is:

> **Price should follow demonstrated value, not feature count.**

A serious investor may pay more for reliable monitoring of 100 stocks
than a casual investor will pay for 1,000 indicators.

------------------------------------------------------------------------

# 26. The Product's Real Moat --- If It Earns One

Do not assume AI is a moat.

Do not assume technical indicators are a moat.

Do not assume a dashboard is a moat.

A potential moat is:

### Reliable data lineage

-   

### Good event/materiality detection

-   

### Longitudinal company context

-   

### User-specific watchlist

-   

### User-specific investment thesis

-   

### Historical evidence

-   

### Excellent signal-to-noise ratio

The longer a user relies on Algo-X to understand their stocks, the more
useful their personal intelligence history becomes.

But this is only worth building after V1 proves demand.

------------------------------------------------------------------------

# 27. Explicitly Avoid the TrustWeave Failure Mode

The lesson from previous work is not:

> "Build less software."

The deeper lesson is:

> **Do not build a sophisticated system before knowing exactly what
> users repeatedly value.**

Therefore:

``` text
Customer value
      ↓
Repeated usage
      ↓
Willingness to pay
      ↓
Product refinement
      ↓
Automation
      ↓
Scale
```

Not:

``` text
Architecture
      ↓
Platform
      ↓
More features
      ↓
More abstractions
      ↓
Launch
      ↓
Search for customers
```

------------------------------------------------------------------------

# 28. Engineering Execution Instructions for Claude

When implementing this mission:

### Step 1 --- Inspect

Read the current repository architecture, product state, backlog,
existing UI, routes, controllers and services.

### Step 2 --- Map

Create a concise mapping:

``` text
Desired V1 capability
        ↓
Existing implementation
        ↓
Gap
        ↓
Minimal change required
```

Do not invent new architecture prematurely.

### Step 3 --- Implement

Prioritize:

1.  primary navigation / information hierarchy
2.  TODAY experience
3.  MY STOCKS experience
4.  What Changed
5.  evidence / explanation
6.  daily brief quality
7.  reliability labels / freshness
8.  onboarding clarity

### Step 4 --- Preserve

Do not delete existing advanced modules.

Move them into secondary/advanced navigation where appropriate.

### Step 5 --- Validate

Run existing tests and relevant manual flows.

Verify:

-   demo mode
-   live mode where possible
-   watchlist
-   morning brief
-   opportunity ranking
-   scanner
-   alerts
-   Telegram
-   authentication

### Step 6 --- Audit trust

Explicitly inspect all claims of:

-   win rate
-   Sharpe
-   profit factor
-   historical performance
-   prediction
-   confidence

Remove or label unsupported claims.

### Step 7 --- Release

Prepare a clean demo experience that can be shared with non-technical
investors.

Do not make the user configure infrastructure unnecessarily.

------------------------------------------------------------------------

# 29. Engineering Rule

If a change can be accomplished by:

-   composing existing components
-   changing navigation
-   changing copy
-   changing default landing screen
-   adding a thin aggregation endpoint
-   adding a small UI card
-   reusing existing services

prefer that over:

-   new framework
-   new backend architecture
-   database migration
-   new state-management system
-   new service layer
-   major refactor

------------------------------------------------------------------------

# 30. Stop Conditions

Do not continue adding features merely because implementation is easy.

Pause after V1.

Release.

Observe.

The next engineering mission must be based on observed user behaviour.

Do not create Mission 8 because "it would be cool."

Create it because:

> **real users repeatedly demonstrated a need.**

------------------------------------------------------------------------

# 31. Definition of Done for This Mission

This mission is complete when:

-   [ ] Algo-X has a clear primary product identity
-   [ ] TODAY is the default/primary experience
-   [ ] user can add stocks they care about
-   [ ] MY STOCKS clearly shows what changed
-   [ ] important items explain why they surfaced
-   [ ] evidence/data freshness is visible where applicable
-   [ ] Morning Brief is concise and useful
-   [ ] Opportunity Ranking is positioned as research priority
-   [ ] unsupported historical/synthetic claims are clearly labelled or
    hidden
-   [ ] advanced trading functionality remains available
-   [ ] no unnecessary architecture rewrite occurred
-   [ ] product can be shared with non-technical users
-   [ ] 20--50 real users can use it without founder hand-holding
-   [ ] usage can be observed/measured
-   [ ] feedback can be collected
-   [ ] product is ready for a 30-day real-user validation

------------------------------------------------------------------------

# 32. Final Product Principle

The goal is not to make users say:

> "Wow, you built a lot."

The goal is to make them say:

> **"I checked Algo-X this morning and it immediately told me what I
> needed to know."**

Then eventually:

> **"I don't want to go back to checking all these things manually."**

And only after that:

> **"I'd happily pay ₹199/month for this."**

That is the signal we are looking for.

------------------------------------------------------------------------

# 33. Final Instruction to Claude

Treat this document as the **new execution direction** for Algo-X.

Do not turn it into a brainstorming session.

Do not propose a large future roadmap before implementing the immediate
objective.

Do not rewrite the project from scratch.

Do not optimize for technical elegance at the expense of release speed.

**Inspect the existing codebase, preserve what is valuable, make the
minimum necessary changes, implement the primary daily
stock-intelligence experience, validate the result, and prepare the
product for real users.**

The immediate objective is:

> **MAKE THE EXISTING ALGO-X PRODUCT USEFUL ENOUGH TO PUT IN FRONT OF
> REAL INVESTORS.**

Not perfect.

Not feature-complete.

Not venture-scale.

**Useful. Trustworthy. Repeatable. Releasable.**
