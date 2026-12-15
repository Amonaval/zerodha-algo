# User guide — EquitySaar

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.

**Current entry:** [Developer guide](../DEVELOPER_GUIDE.md), [architecture](../ARCHITECTURE.md), [broker setup](../.plans/DS09_BROKER_SETUP.md). Current daily research entry Today (/), My Stocks (/my-stocks), portfolio (/portfolio), Discover/opportunities; advanced legacy screens remain secondary. Broker optional. Explicit sample mode DEMO_MODE=true; daily brokerless mode supported. Sign in with current legacy profile; no Google/email Supabase flow yet. No real orders. Verified baseline 7576375: CI 49554165652 passed Node22.23.5/npm10.9.9, backend 21/21, frontend 4/4, strict CRA build. Audit 49554165775 root full 21/prod 19 (3 critical,9 high); client full 97/prod 6 (0 critical,3 high). Runtime/host/browser acceptance remains pending.
Modernization is planned, no UI change yet. TECH00 approved plan: Node26 primary/24 fallback, CRA-to-Vite, Express5, supported React/MUI/router, TanStack Query and modern verification before MU01B. TECH01 runtime verified; TECH02B next. See .plans/TECH_MODERNIZATION.md.

---
## Historical user guide (Nov 2026; older screen names and behavior)
The following sections are retained as feature reference; old startup defaults, auth.html, strategy activation and trading descriptions are not instructions to enable those functions.

---

## Quick Start (Demo Mode)

The app works **without a Kite API key**. When `KITE_API_KEY` is not set in `.env`, it auto-enters Demo Mode and all market data comes from the mock service.

```bash
npm run dev:all       # starts backend (port 5000) + frontend (port 3000)
```

Open **http://localhost:3000** in your browser.

**What's pre-loaded in demo mode:**
- 7 instruments: SBIN, INFY, TCS, RELIANCE, HDFCBANK, ICICIBANK, WIPRO
- Each instrument is scenario-biased so scanner templates fire immediately (see Scanner section)
- 25 trades in `profiles/amol/trades.json` to populate Trade History
- VIX randomized between 13–18 to exercise volatility adjustment logic
- Two open paper positions: SBIN (15 qty) and TCS (2 qty)

---

## 1. Dashboard (`/`)

**What it shows:** Live watchlist with prices, indicators, and strategy signals.

**How to use:**
1. The watchlist starts with SBIN, INFY, TCS, RELIANCE, HDFCBANK, ICICIBANK, WIPRO in demo mode
2. Each row shows: last price, RSI, VWAP, volume, strategy signal (BUY/SELL/HOLD)
3. Click any row to expand indicator details (SMA, EMA, Bollinger Bands, StochRSI)
4. Active strategies evaluate every second — green chip = BUY signal, red = SELL signal

**What to test:**
- Watch prices update in real-time (mock generates small random ticks)
- Activate a strategy from the Strategies page and watch signals appear here
- The VIX chip in the top bar changes colour as VIX fluctuates:
  - Green ≤ 15: low vol, normal sizing
  - Blue 15–18: moderate vol, 10% smaller positions
  - Amber 18–22: elevated vol, 25% smaller positions
  - Red > 22: high vol, 50% smaller positions

---

## 2. Order Radar (`/radar`)

**What it shows:** Real-time list of stocks with ≥ 30% buyer order book imbalance — stocks where buyers are overwhelming sellers right now.

**How it works:** `RadarService` reads order book depth every 2 seconds and computes `buyerRatio = totalBuyQty / totalSellQty`. A stock enters the Radar when its ratio ≥ 1.3 (more than 30% more buy orders).

**In demo mode:**
- SBIN, TCS, HDFCBANK have biased depths → buyerRatio ~1.3–1.6 → these appear on Radar
- WIPRO has seller-biased depth → buyerRatio ~0.5 → appears as a sell signal

**How to use:**
1. Navigate to `/radar`
2. Watch the feed update — stocks with strong buy imbalance float to the top
3. Click a stock to see the full depth ladder (5 bid/ask levels)
4. Use this alongside the Scanner to confirm: a scan match with a Radar score > 0.6 is a stronger signal

**Key metric:** Radar Score (0–1). Computed from: ratio, volume spike, price position vs VWAP.

---

## 3. Market Scanner (`/scanner`)

**What it shows:** Template-based stock scans. Run any template on demand or watch it in the background.

### Pre-built Templates and What They Find in Demo Mode

| Template | Trigger Condition | Demo Match |
|----------|-------------------|------------|
| Momentum Burst | RSI > 60, volume > 1.5× avg, price > VWAP | INFY, WIPRO |
| Oversold Reversal | RSI < 35, buyerRatio > 1.2 | SBIN |
| Volume Breakout | Volume > 2× average | ICICIBANK |
| VWAP Reclaim | Price > VWAP, buyerRatio > 1.0 | HDFCBANK |
| Weak Hands Exit | RSI > 70, buyerRatio < 0.7 | WIPRO |
| StochRSI Oversold | StochRSI < 20, RSI < 45, buyerRatio > 1.0 | TCS |
| MACD Bullish Cross | MACD histogram > 0, volume > 1.2× avg | RELIANCE |

**How to run a scan:**
1. Navigate to `/scanner`
2. Click **Run** on any template card
3. Results appear below: symbol, price, % change, RSI, VWAP, buyer ratio
4. Click a match to see the full indicator set

**Custom scan:**
1. Click **+ Custom Scan**
2. Add conditions (indicator, operator, value) — e.g. `rsi < 30` AND `buyerRatio > 1.5`
3. Click **Run** — results use the same 7 demo instruments

---

## 4. Scan Watchdog

**What it does:** Puts a scanner template into background watch mode. Every 2 minutes it re-scans. Stocks that newly appear (were absent last cycle) trigger a Telegram alert and a UI notification.

**How to enable:**
1. On the Scanner page, toggle the **Watch** switch on any template card
2. The card gains a "WATCHING" badge
3. The **New Matches** feed on the right shows the last 20 newly-matched stocks across all watched templates

**Telegram alert format:**
```
👁 New Scanner Match
Template: Oversold Reversal Candidate
Symbol: SBIN | ₹625.50
RSI: 28.4 | Volume: 1.6×
VWAP: Below | Buyer Ratio: 1.58
Radar Score: 0.72 | Sector: Banking
VIX: 15.2 (Low Volatility)
```

**Morning brief:** Every weekday at 9:00 AM IST, a Telegram message summarises all watched templates + their current matches. Configure Telegram in Settings.

**Stopping watch mode:** Toggle the Watch switch off, or restart the server.

---

## 5. Sector Heatmap (`/heatmap`)

**What it shows:** A colour-coded grid of Nifty sectors, each tile showing the sector's aggregate price change %.

**Sectors displayed:** Banking, IT, Auto, Pharma, FMCG, Metal, Energy, Infra, Realty, NBFCs (10 sectors, 50+ stocks mapped).

**Colour scale:** Dark red (< −2%) → Red → Yellow → Green → Dark green (> +2%)

**In demo mode:** Sector values are estimated from mock instrument prices. SBIN drives Banking, INFY + TCS + WIPRO drive IT, RELIANCE drives Energy.

**How to use:**
1. Navigate to `/heatmap`
2. Hover over a sector tile to see the top movers within that sector
3. Use it for top-down analysis: identify which sectors are strong before running stock-level scans
4. Rotate between heatmap + scanner: green sectors → run Momentum Burst scan; red sectors → run Oversold Reversal scan

---

## 6. Alert Manager (`/alerts`)

**What it shows:** Create and manage price/indicator alerts. When a condition is met, a Telegram message fires and a browser notification appears.

**Alert types:**
| Type | Example | Trigger |
|------|---------|---------|
| Price above | SBIN > ₹650 | Fires when last_price crosses above threshold |
| Price below | INFY < ₹1400 | Fires when last_price crosses below threshold |
| RSI above | TCS RSI > 70 | Fires when RSI crosses above value |
| RSI below | SBIN RSI < 30 | Fires when RSI crosses below value |
| Volume spike | ICICIBANK volume > 2× | Fires when volume ratio exceeds multiplier |

**How to create an alert:**
1. Navigate to `/alerts`
2. Click **+ New Alert**
3. Select: Symbol, Alert Type, Threshold Value
4. Toggle Telegram notification on/off per alert
5. Click **Save** — the alert goes active immediately

**In demo mode:** SBIN RSI will naturally drop below 35 (see Scanner scenarios), so setting a "SBIN RSI < 35" alert will fire within a few scan cycles.

**Managing alerts:**
- Alerts show status: ACTIVE, TRIGGERED, PAUSED
- Once triggered, an alert auto-pauses (re-activate manually)
- Delete alerts you no longer need — they persist across restarts in memory

---

## 7. Trade History (`/trades`)

**What it shows:** All paper trades with P&L, strategy attribution, and summary stats.

**Pre-loaded demo data (25 trades, Nov 2–24 2026):**
- 23 completed trades + 2 open positions
- Stocks: SBIN, INFY, TCS, RELIANCE, HDFCBANK, ICICIBANK, WIPRO
- Strategies used: RSI Oversold, VWAP Breakout, Support Bounce, Volume Spike, Momentum, Mean Reversion, Resistance Breakout, Trend Following, Intraday Scalper
- Net P&L: approximately +₹1,799
- Win rate: ~65% (15 wins / 23 closed)

**Summary cards:**
- Total Trades / Completed Trades / Win Rate / Total P&L

**Filter by status:** OPEN, COMPLETE, CANCELLED

**How to generate new trades:**
1. Go to Strategies page, activate a strategy
2. When a strategy fires a signal on the Dashboard, the paper trading service places a mock order
3. The order appears here with entry price, quantity, and brokerage

**P&L calculation:** `(exitPrice - entryPrice) × qty − brokerage (0.03%) − slippage (0.1%)`

---

## 8. Strategy Builder (`/strategies`)

**What it shows:** Create, activate, and manage automated trading strategies.

**Pre-built strategies (10 in library):**

| Strategy | Risk | Win Rate | Key Condition |
|----------|------|----------|---------------|
| RSI Oversold Reversal | Low | 65% | RSI < 30 |
| Golden Cross Momentum | Medium | 58% | SMA20 > SMA50 |
| VWAP Breakout | Medium | 62% | Price above VWAP with volume |
| Morning Gap Up | High | 57% | 2%+ gap at open |
| Support Bounce | Low | 68% | Price at support level |
| Volume Spike Catcher | High | 53% | Volume > 2× average |
| Trend Following | Medium | 55% | Trailing stop on strong trends |
| Mean Reversion | Low | 72% | Fade extreme RSI moves |
| Resistance Breakout | Medium | 57% | Price breaks resistance |
| Intraday Scalper | High | 63% | Quick 0.5–1% profits |

**How to activate a strategy:**
1. Navigate to `/strategies`
2. Click **Load from Library** to browse pre-built strategies
3. Select one, click **Add to My Strategies**
4. Toggle the **Active** switch — the strategy now evaluates every second on your watchlist
5. Signals appear on the Dashboard and in the trade history when executed

**Creating a custom strategy:**
1. Click **+ New Strategy**
2. Set: Name, risk tolerance, instruments to trade
3. Add conditions using the visual rule builder
4. Set stop-loss % and target %
5. Save and activate

**Safety note:** `paperTrading: true` is locked in `profiles/amol/config.json`. No real orders will be placed.

---

## 9. Settings (`/settings`)

**Profile selector:**
- Switch between `amol` (AGGRESSIVE, 20 trades/day limit, ₹1L capital) and `shailja` (default config)
- Each profile has independent strategies, watchlists, trades, and journal

**Paper Trading Dashboard:**
- Shows open positions, available capital, day P&L, total P&L
- Capital resets to ₹1,00,000 on each server restart

**Telegram Setup:**
1. Create a Telegram bot via @BotFather → get bot token
2. Get your chat ID (message @userinfobot)
3. Enter token + chat ID in Settings → Telegram section
4. Test with the **Send Test** button
5. All alerts, scan matches, and trade notifications will now go to Telegram

**Strategy library:** View all pre-built strategies and their performance stats

---

## 10. Trade Journal (`/journal`)

**What it shows:** A complete view of your paper trading history with performance analytics, an equity curve, and filterable trade records.

**How to use:**
1. Navigate to `/journal` via the sidebar (**Trade Journal** item)
2. The page loads all trades from `profiles/amol/trades.json` automatically
3. Summary cards at the top show: Total Trades, Completed, Win Rate, Net P&L, Open Positions

**Equity Curve:**
- Shows cumulative P&L across all completed trades sorted by date
- Green area = profitable run, red area = drawdown
- Hover a data point to see the instrument name, date, and P&L for that trade

**Strategy Performance Table:**
- Groups completed trades by strategy name
- Shows trade count, win rate chip (green ≥ 60%, amber 40–60%, red < 40%), net P&L, and avg P&L per trade

**Filtering Trades:**
| Filter | Options |
|--------|---------|
| Status | All / Wins / Losses / Open |
| Strategy | dropdown of all strategy names in the journal |
| Symbol | dropdown of all instruments traded |
| Date range | From / To date pickers |

**Trade table columns:** Date, Symbol, Exchange, Strategy, Type (BUY/SELL), Qty, Entry Price, Exit Price, Status chip, P&L, P&L%

**Testing in demo mode:**
- 25 paper trades are pre-loaded on every server start (23 complete, 2 open)
- Net P&L ≈ +₹1,799 | Win rate ≈ 65% | Date range: Nov 2–24 2026
- Try each filter combination: filter by "RSI Oversold Reversal", set date to Nov 10–20, then toggle to "Wins only"

**Config needed:** None — data comes from `profiles/amol/trades.json` which is seeded automatically.

---

## 11. VIX Indicator (AppBar)

The **VIX chip** in the top navigation bar shows India VIX (volatility index) in real-time.

**Colour bands:**
| VIX Range | Colour | Meaning | Position Size Adjustment |
|-----------|--------|---------|--------------------------|
| ≤ 15 | Green | Low volatility | Normal (100%) |
| 15–18 | Blue | Moderate | −10% |
| 18–22 | Amber | Elevated | −25% |
| > 22 | Red | High | −50% |

**In live mode:** VIX fetched every 5 min from Kite Connect (`NSE:INDIA VIX`), NSE website as fallback.

**In demo mode:** Randomized 13–18 every 5 minutes so position sizing logic is exercised.

---

## Demo Mode Scenario Summary

| Symbol | Designed to match | Key indicators |
|--------|------------------|----------------|
| SBIN | Oversold Reversal Candidate | RSI ~28, buyerRatio ~1.6 |
| INFY | Momentum Burst | RSI ~80, volume 1.7× avg, price > VWAP |
| TCS | StochRSI Oversold | StochRSI ~0, RSI ~25, buyerRatio ~1.3 |
| RELIANCE | MACD Bullish Cross | histogram > 0, volume 1.3× avg |
| HDFCBANK | VWAP Reclaim | price > VWAP, buyerRatio ~1.3 |
| ICICIBANK | Volume Breakout | volume 3× avg (~950k vs ~300k) |
| WIPRO | Weak Hands Exit | RSI ~85, buyerRatio ~0.5 |

> Run **all 7 scanner templates** in one session to see every template fire at least once.

---

## Troubleshooting

| Problem | Cause | Fix |
|---------|-------|-----|
| Scanner returns 0 matches | Server just started, history not built yet | Wait 1 scan cycle or restart; demo mode pre-seeds history now |
| VIX stuck at 15.0 | NSE API blocked (403) | App now uses Kite API as primary; this only affects live mode |
| Telegram alerts not arriving | Bot not configured | Go to Settings → Telegram, enter token + chat ID |
| Trade history empty | `trades.json` cleared | Pre-loaded demo data is in `profiles/amol/trades.json` |
| Prices not updating | WebSocket disconnected in live mode | Demo mode uses polling; check `.kite_token` for live mode |

---

## 11. Backtesting

**Route:** `/backtest`

### What it does
Simulates a strategy against historical price data bar-by-bar to measure performance before risking real capital. Each bar checks the strategy's entry conditions, then manages the open position with a stop-loss and take-profit until exit.

### How to use
1. Navigate to **Backtest** in the sidebar.
2. Select a **Strategy** from the dropdown (all 10 built-in strategies are available).
3. Choose a **Symbol** (10 Nifty stocks pre-loaded) and **Days** (60–730).
4. Set **Capital** (starting ₹), **Slippage %** (cost of market impact), and **Brokerage ₹** (per trade flat fee).
5. Click **Run** — results appear in ~1 second.

### What you get
- **6 metric cards**: Total Trades, Win Rate, Net P&L, Profit Factor, Max Drawdown %, Sharpe (approx)
- **Equity curve**: Portfolio value over time with entry capital reference line
- **Monthly P&L bar chart**: green/red bars per calendar month
- **Trade log**: every simulated trade with entry/exit date, price, qty, reason (TAKE_PROFIT / STOP_LOSS / END), and RSI at entry

### Demo mode
In demo mode, **synthetic OHLCV data is generated automatically** — no Kite API key needed. The price series uses realistic random-walk with ~2.5% daily volatility. Results will vary between runs (data is generated fresh each time), which is useful for understanding how a strategy behaves under different market conditions.

### Config options
| Field | Default | Notes |
|-------|---------|-------|
| Strategy | — | Any built-in or custom strategy's conditions + SL/TP are used |
| Symbol | RELIANCE | Symbol is decorative in demo mode (synthetic data only) |
| Days | 180 | Number of calendar days of history to simulate |
| Capital | ₹1,00,000 | Starting portfolio value |
| Slippage | 0.1% | Added to entry price, subtracted from exit proceeds |
| Brokerage | ₹20 | Flat fee per trade (both sides) |

### Interpreting results
- **Profit Factor > 1.5** — strategy has an edge
- **Max Drawdown < 15%** — acceptable risk
- **Win Rate > 50%** — but check avg win vs avg loss too
- **Sharpe > 1** — good risk-adjusted return

---

## 12. ATR Dynamic Stop-Loss

**Available in:** Live mode (Kite API key configured) with auto-trading enabled

### What it does
Instead of a fixed percentage stop-loss (e.g. always 2%), the ATR (Average True Range) stop-loss adapts to each stock's current volatility. A stock moving ±50 points per bar gets a wider stop than one moving ±5 points — avoiding premature stops on volatile stocks while keeping tight stops on quiet ones.

**Formula:** `stop_loss_price = entry_price − (1.5 × ATR₁₄)`

The percentage equivalent is clamped between **0.5%** (minimum) and **10%** (maximum) to prevent extreme values.

### How it works
When a strategy signal fires, the engine:
1. Takes the last 14+ price bars from the stock's history
2. Synthesizes OHLC (open, high, low, close) from consecutive close prices
3. Computes ATR(14) using the standard True Range formula
4. Derives `atrStopPct = (1.5 × ATR / entryPrice) × 100`
5. Clamps to [0.5%, 10%], then applies VIX adjustment on top
6. Falls back to the strategy's fixed stop-loss if fewer than 15 history bars are available

### Checking the log
When a trade fires, the backend log shows:
```
📐 ATR Stop-Loss: ATR=12.50, 1.5×ATR=18.75, SL=1.21% (was fixed 2%)
📊 VIX Adjustment: 18.5 (NORMAL) - Qty: 1 → 1, Stop: 1.21% → 1.42%
```

### Config (`backend/config/trading.config.js`)
| Key | Default | Meaning |
|-----|---------|---------|
| `risk.atr.enabled` | `true` | Turn ATR stop-loss on/off |
| `risk.atr.multiplier` | `1.5` | Wider = fewer premature stops; tighter = more protection |
| `risk.atr.period` | `14` | ATR lookback bars |
| `risk.atr.minStopPct` | `0.5` | Minimum stop-loss % |
| `risk.atr.maxStopPct` | `10` | Maximum stop-loss % |

### Demo mode
The mock service exposes `getOHLCHistory(symbol)` which derives deterministic OHLC from the scenario price histories, so ATR can be computed without a real Kite connection. Strategy evaluation is skipped in demo mode (no live ticker feed), so ATR stop-loss activates once a live API key is configured.


---

## Morning Brief (Mission 1)

### What it does
The Morning Brief is the first screen you should check each trading day. It synthesises India VIX, sector performance and scanner results into a single concise view — targetted at under 60 seconds to scan.

**Available from:** `GET /api/morning-brief` and the **Home** page (the `/` route after the Mission 0 navigation update)

### What the brief shows
| Section | What it tells you |
|---------|------------------|
| **India VIX + Regime** | Current volatility level (VERY_LOW / LOW / NORMAL / ELEVATED / HIGH / EXTREME) with a plain-language recommendation |
| **VIX Trend** | Whether VIX is RISING, FALLING or STABLE vs recent history |
| **Market Sentiment** | BULLISH / BEARISH / MIXED based on how many sectors are advancing vs declining |
| **Sector Leaders** | Top 3 advancing sectors with change % |
| **Sector Weakness** | Top 2 declining sectors |
| **Top Setups** | Stocks matching multiple scanner templates — sorted by number of matching templates (more templates = more conviction) |
| **Scan Summary** | Per-template match count with top symbols |

### Telegram delivery
The brief is sent automatically at **9:00 AM IST, Monday–Friday** to every profile that has Telegram configured.

To receive it:
1. Go to **Settings → Telegram** and configure your bot token + chat ID
2. The brief fires automatically at market open

### Demo mode
In demo mode (no Kite API key), the brief returns realistic synthetic data — 7 sector leaders/laggers, 5 top setups from the scenario-biased instruments, and a NORMAL VIX regime. This allows full testing on market holidays.

### No strong setup
If no scanner templates return matches, the brief shows:
> No strong setups today — consider waiting.

This is intentional. The system is not optimised to always produce a signal. Signal quality matters more than signal quantity.

### REST endpoint
```
GET /api/morning-brief
→ { success: true, data: { generatedAt, date, regime, marketSentiment, breadth, sectorLeaders, sectorLaggers, topOpportunities, scanSummary, noSetup, dataSource } }
```

### dataSource field
| Value | Meaning |
|-------|---------|
| `live` | Real Kite Connect data |
| `demo` | Synthetic mock data (no API key configured) |

---

## Opportunity Ranking Engine (Mission 2)

**Route:** `/opportunities`  
**API:** `GET /api/opportunities`

### What it does
The Opportunity Ranking Engine scores every instrument in the universe across five independent factors and returns them ranked from most to least interesting. Each score component includes a plain-English reason so you understand **why** a stock ranks where it does.

Scores are always traceable — no "black box" rankings.

### Scoring factors (total 100 pts)

| Factor | Weight | What it measures |
|--------|--------|-----------------|
| **Trend** | 25 pts | Price vs SMA20 (13 pts) + SMA20 vs SMA50 direction (12 pts) |
| **Momentum / RSI** | 20 pts | RSI position: 50–65 is ideal momentum entry; 25–35 is oversold reversal; >80 or <15 score low |
| **Volume** | 20 pts | Current volume vs 20-bar average: 3×+ = 20 pts, below average = 2 pts |
| **Relative Strength vs NIFTY** | 20 pts | Stock's total change vs NIFTY's change over the same window |
| **VIX Regime** | 15 pts | VIX 12–15 = 15 pts (optimal); VIX >35 = 0 pts (avoid) |

### Interpreting scores
| Score | Label | What to do |
|-------|-------|-----------|
| 75–100 | Strong | High-conviction setup — worth deeper research |
| 60–74 | Moderate | Interesting, review the breakdown before acting |
| 45–59 | Weak | Only 1–2 factors aligned — caution |
| 0–44 | Low | Multiple factors against it — skip |

### How to use
1. Navigate to **Opportunities** in the sidebar (Intelligence section).
2. Cards are sorted highest-score-first. Each card shows: symbol, price, score ring (0–100), and a mini factor bar row.
3. Click any card to expand the full 5-factor breakdown with per-factor score, max points, and reason text.
4. Use the **Refresh** button to recompute scores (results are cached for 1 minute server-side).

### Reading the breakdown panel

Each expanded card shows five factor rows:
- **Score / Max** — how many of the available points this stock earned for that factor
- **Reason** — the specific value that drove the score (e.g. "RSI 54.2 — ideal momentum zone (50–65)")
- A progress bar showing the fill percentage

**Missing data** is shown explicitly — if a factor cannot be computed (e.g. fewer than 50 price bars means no SMA50), the reason says so and a neutral score is applied rather than hiding the gap.

### Demo mode
In demo mode (no Kite API key), scores are computed from the same scenario price histories used by the Scanner. Each of the 7 instruments is biased toward a different setup:

| Symbol | Scenario | Expected high score |
|--------|---------|-------------------|
| HDFCBANK | VWAP Reclaim — steady rise | Trend + Momentum |
| RELIANCE | MACD Bullish Cross — recovery after decline | Trend + Momentum |
| INFY | Momentum Burst — strong uptrend | Trend + Rel. Strength |
| ICICIBANK | Volume Breakout — flat price, high volume | Volume |
| WIPRO | Overbought — extended uptrend | Trend (but Momentum penalised) |
| SBIN | Oversold Reversal — falling price | Momentum reversal zone |
| TCS | StochRSI Oversold — sharp recent decline | Momentum (early oversold) |

This gives a diverse, realistic mix every time. Refresh to see updated scores as the demo price histories evolve.

### REST response structure
```json
GET /api/opportunities
{
  "success": true,
  "data": {
    "opportunities": [
      {
        "symbol": "HDFCBANK",
        "name": "HDFC Bank Limited",
        "totalScore": 75,
        "price": 1687.25,
        "dataPoints": 50,
        "breakdown": {
          "trend":       { "score": 25, "max": 25, "reason": "...", "data": { "sma20": 1680, "sma50": 1668, "pctFromSma20": 1.8 } },
          "momentum":    { "score": 20, "max": 20, "reason": "RSI 54.2 — ideal momentum zone (50–65)", "data": { "rsi": 54.2 } },
          "volume":      { "score": 8,  "max": 20, "reason": "Volume 1.2× avg — slightly elevated", "data": { "volumeVsAvg": 1.2 } },
          "relStrength": { "score": 10, "max": 20, "reason": "+0.5% vs NIFTY — inline with market", "data": { "stockChangePct": 1.4, "niftyChangePct": 0.9 } },
          "vixRegime":   { "score": 12, "max": 15, "reason": "VIX 16.4 — normal volatility", "data": { "vix": 16.4 } }
        }
      }
    ],
    "computedAt": "2026-11-24T09:00:00.000Z",
    "dataSource": "demo",
    "vix": 16.4
  }
}
```

### dataSource field
| Value | Meaning |
|-------|---------|
| `live` | Scores computed from live scanner price histories |
| `demo` | Scores computed from scenario price histories (mock service) |

---

## 12. Evidence Cards — Why This Stock (`/opportunities` → expand → "Why This Stock")

**What it does:** Each opportunity card has a second tab — "Why This Stock" — that provides a deeper evidence layer: plain-English signals, all technical indicator values, and key price levels. This answers *why* a stock ranked highly without opening 5 external tools.

### How to use
1. Navigate to **Opportunities** in the sidebar.
2. Click any opportunity card to expand it.
3. The expanded panel now has two tabs: **Score Breakdown** (factor scores) and **Why This Stock** (evidence).
4. Switch to **Why This Stock** — evidence loads automatically on first view.
5. Evidence is cached for 2 minutes server-side; switch away and back to reload.

### Reading the evidence panel

**Summary line** — a 1–2 sentence plain-English narrative describing the stock's technical posture (e.g. "HDFCBANK has a favorable setup with 3 positive signals and no major risks").

**Technical Signals** — up to 6 key signals extracted from all computed indicators:
| Signal type | Icon | Meaning |
|-------------|------|---------|
| Positive | ✅ green | Bullish signal worth noting |
| Risk | ⚠️ red | A flag that warrants caution |
| Neutral | ⬛ grey | Present but not decisively bullish or bearish |

Each signal has a short label (e.g. "RSI Momentum Zone") and a detail line explaining the specific value.

**Indicators panel** — raw computed values:
- RSI (14), SMA 20, SMA 50, VWAP, ATR (14), Volume vs Avg
- BB Upper / Lower, MACD Histogram, StochRSI

**Key Levels** — Support, Resistance, VWAP anchors from recent price history.

**Sector** — sector classification from the sector mapping (e.g. Banking, IT, Energy).

### Signal types generated

| Signal label | Positive when | Risk when |
|---|---|---|
| RSI | 25–65 (oversold or momentum zone) | >72 overbought |
| MACD | Histogram > 0 | Histogram < 0 |
| SMA Trend | Price > SMA20, SMA20 > SMA50 | Price < SMA20 or death cross |
| Bollinger Band | Near lower band (<10%) | Near upper band (>90%) |
| Volume | ≥ 1.5× average | < 0.7× average |
| StochRSI | Oversold (<20) | Overbought (>80) |
| VWAP | Price above VWAP | Price below VWAP |

### Demo mode
Evidence works fully in demo mode — all 7 instruments generate a complete evidence card from their scenario price histories. Each instrument's pre-biased history produces realistic (and different) signals:

| Symbol | Expected evidence signals |
|--------|--------------------------|
| HDFCBANK | Above VWAP, SMA Uptrend, Elevated Volume |
| INFY | RSI Overbought risk (RSI ~80), MACD Bullish, Near Upper Band risk |
| RELIANCE | MACD Bullish, SMA Uptrend, Above VWAP |
| SBIN | RSI Oversold positive, Near Lower Band, Below VWAP risk |
| TCS | StochRSI Oversold positive, Below SMA20 risk |
| ICICIBANK | Volume Surge positive, Mid Bollinger neutral |
| WIPRO | RSI Overbought risk, StochRSI Overbought risk, Above VWAP |

### REST endpoint
```
GET /api/opportunities/:symbol/evidence
→ { success: true, data: { symbol, name, price, generatedAt, dataSource, summary, signals, technicals, keyLevels, sector, dataPoints } }
```

**signals array item:**
```json
{ "type": "positive|risk|neutral", "label": "RSI Momentum Zone", "detail": "RSI at 54.2 — ideal momentum zone. Not overbought, trending higher." }
```

**technicals object:**
```json
{ "rsi": 54.2, "sma20": 1680.5, "sma50": 1668.0, "vwap": 1675.0, "atr": 12.5, "volumeVsAvg": 1.4,
  "macd": { "macd": 5.2, "signal": 3.1, "histogram": 2.1, "bullish": true },
  "stochRsi": { "value": 62.0, "overbought": false, "oversold": false },
  "bollingerBands": { "upper": 1720.0, "middle": 1680.0, "lower": 1640.0, "pctB": 0.72 } }
```

---

## 13. What Changed (`/` → "What Changed" card)

**What it does:** Answers "what changed enough that I should care?" by detecting categorical state transitions in tracked stocks since your last session. Only changes significant enough to alter an investor's attention are surfaced — not every minor price move.

### How to use
1. Open the **Intelligence Home** (`/`). The "What Changed" card loads automatically.
2. Changes are sorted by significance: **HIGH** (red) first, then **MEDIUM** (orange), then **LOW** (grey).
3. Click **New Session** to reset the baseline to now — future changes will be detected relative to this new snapshot.
4. The header shows when the snapshot was taken and how many symbols are being tracked.

### Change types detected

| Change Type | Trigger | Significance |
|---|---|---|
| RSI Zone | RSI crossed into/out of oversold (<30), extreme oversold (<20), or overbought (>72) | HIGH |
| RSI Zone | RSI moved between building/momentum/strong | MEDIUM |
| MACD | MACD histogram flipped positive ↔ negative | MEDIUM |
| Trend | Price vs SMA20/SMA50 structure changed (e.g. uptrend → downtrend) involving a major state | MEDIUM |
| Volume | Volume moved into spike territory (≥2× average) | MEDIUM |
| Trend | Minor SMA20 cross (above ↔ below) | LOW |
| Volume | Volume moved from normal to elevated or weak | LOW |
| VWAP | Price crossed above/below VWAP | LOW |

### Shared architecture note
Change detection uses `backend/utils/market-state.js` — a shared utility that derives categorical states (rsiZone, volumeBand, trendBias, macdBias, vwapPosition) from raw indicator values. This same utility will be reused by Mission 6 (Portfolio Intelligence) to avoid duplicating threshold logic.

### Demo mode
In demo mode, 5 pre-canned changes are returned that match the scenario instrument states:

| Symbol | Change | Significance |
|---|---|---|
| INFY | RSI: momentum → overbought | HIGH |
| SBIN | RSI: building → oversold | HIGH |
| RELIANCE | MACD: bearish → bullish | MEDIUM |
| TCS | Trend: above_sma20 → downtrend | MEDIUM |
| ICICIBANK | Volume: normal → spike | MEDIUM |

### REST endpoints
```
GET  /api/changes           → { changes, snapshotAt, detectedAt, dataSource, symbolCount }
POST /api/changes/snapshot  → { snapshotAt, symbolCount }   (resets baseline)
```

**ChangeEvent object:**
```json
{
  "symbol": "SBIN",
  "sector": "Banking",
  "changeType": "rsi_zone",
  "significance": "high",
  "from": "building",
  "to": "oversold",
  "detail": "SBIN RSI dropped into oversold zone (20–30) — potential mean-reversion setup forming.",
  "price": 601.80,
  "detectedAt": "2026-11-24T09:15:00.000Z"
}
```



---

## 14. Backtesting — Historical vs Synthetic Data (Mission 5)

### What changed in Mission 5

The backtest engine now distinguishes clearly between **real historical data** and **synthetic demo data**, and adds an **in-sample / out-of-sample validation split** to catch overfitting.

### Data sources

| Mode | Data Source | Label shown |
|------|-------------|-------------|
| Demo mode (no Kite key) | Deterministic synthetic OHLCV per symbol | `SYNTHETIC DATA — Demo Mode` (orange banner) |
| Live mode (Kite key present) | Real NSE daily candles via `kite.getHistoricalData()` | `HISTORICAL DATA (Kite)` (green banner) |
| Live mode — Kite error/offline | Falls back to synthetic | `SYNTHETIC DATA — Kite unavailable` (orange banner) |

### In-sample / Out-of-sample split

The **OOS %** field (default 20%) holds back the final portion of candles as a validation window:

- **In-Sample Training** — the strategy is evaluated here. Metrics here are "what this strategy did on training data."
- **Out-of-Sample Validation** — a held-out period never used in strategy evaluation. Metrics here are "how the strategy actually generalised."

If in-sample win rate is 65% but out-of-sample is 35%, the strategy is overfit. The UI shows a red overfitting warning when the gap exceeds 15 percentage points.

Set OOS % to 0 to skip the split and run a full-window backtest.

### How to test in demo mode

1. Start the app: `npm run dev:all`
2. Navigate to `/backtest`
3. Select any strategy (e.g., "RSI Oversold Reversal")
4. Select a symbol (e.g., INFY or SBIN)
5. Leave OOS % at 20 and click **Run**
6. The orange `SYNTHETIC DATA — Demo Mode` banner should appear
7. Two metric panels show: "In-Sample Training" and "Out-of-Sample Validation"
8. The equity curve shows a vertical orange line marking the OOS split date
9. The Trade Log accordion has two tabs: In-Sample and Out-of-Sample

### How to test with a live Kite key

1. Set `KITE_API_KEY`, `KITE_API_SECRET` in `.env` and authenticate at `http://localhost:5000/auth.html`
2. Run a backtest — the green `HISTORICAL DATA (Kite)` banner appears
3. Results are computed on real NSE daily candles

### REST endpoint

```
POST /api/backtest/run
Body: {
  strategyId: "rsi_oversold",
  symbol: "INFY",
  days: 180,
  capital: 100000,
  slippage: 0.1,
  brokerage: 20,
  outOfSamplePct: 20
}

Response:
{
  strategyName, symbol, dataSource,
  totalBars, splitDate, capital,
  inSample:    { fromDate, toDate, bars, metrics, trades },
  outOfSample: { fromDate, toDate, bars, metrics, trades } | null,
  equity: [{ date, value, period }]
}
```

### dataSource values

| Value | Meaning |
|-------|---------|
| `HISTORICAL_KITE` | Real NSE candles from Kite Connect |
| `SYNTHETIC_DEMO` | Deterministic synthetic candles (demo mode) |
| `SYNTHETIC_FALLBACK` | Synthetic candles used because Kite failed |

---

## 15. Portfolio Intelligence (Mission 6)

### What it does

Answers "how healthy is my current portfolio?" without opening 5 tools. For each open paper trade, it assigns a health rating, explains why, and surfaces sector concentration and correlation risks.

### Health ratings

| Rating | Meaning | When assigned |
|--------|---------|---------------|
| URGENT | Immediate review needed | Downtrend + oversold, or loss > 8% |
| WATCH  | Potential risk forming | RSI overbought, downtrend, or loss > 3% |
| REVIEW | Mixed signals | Below SMA20 + MACD bearish, or small loss |
| HOLD   | Setup intact | Uptrend or above SMA20, RSI healthy, in profit |

### Sector concentration risk

| Level | Trigger | Meaning |
|-------|---------|---------|
| HIGH | Single sector ≥ 40% of portfolio | Concentrated exposure |
| MEDIUM | 25–40% | Worth monitoring |
| LOW | < 25% | Well diversified |

### Correlation panel

Shows pairs of holdings with Pearson correlation |r| > 0.4. HIGH (|r| > 0.7) means the two holdings move almost in lockstep — a sector event hits both simultaneously.

### How to test in demo mode

1. `npm run dev:all`
2. Navigate to `/portfolio` (Intelligence → Portfolio in the sidebar)
3. Demo shows 5 holdings covering all 4 health states: INFY (HOLD), SBIN (URGENT), RELIANCE (HOLD), TCS (REVIEW), ICICIBANK (WATCH)
4. Click any holding row to expand signals + risk flags + raw market state
5. Sector Concentration shows IT at 43% (HIGH), Banking 33% (MEDIUM), Energy 23% (LOW)
6. Correlations panel shows INFY↔TCS (0.86 HIGH) and SBIN↔ICICIBANK (0.74 HIGH)

### REST endpoint

```
GET /api/portfolio/intelligence?profile=amol
Response: {
  holdings: [{ symbol, sector, qty, entryPrice, currentPrice, pnlAbs, pnlPct,
               health, healthReason, signals, riskFlags, marketState }],
  sectors:  [{ sector, holdingCount, allocation, allocRisk, symbols }],
  correlations: [{ symbolA, symbolB, r, risk, note }],
  summary:  { URGENT, WATCH, REVIEW, HOLD, totalHoldings, portfolioValue,
              totalPnL, totalPnLPct, topRisk, dataSource }
}
```

---

## 16. Strategy / Paper Trading Integration (Mission 7)

Connects the intelligence layer (Opportunities + Evidence) with the execution layer (Paper Trading + Journal). This completes the product loop: **Opportunity → Evidence → Strategy → Paper Trade → Journal**.

### How to use

1. Navigate to `/opportunities` (Intelligence → Opportunities)
2. Click any opportunity card to expand it
3. Click the **"Why This Stock"** tab to load the evidence (this is required before the Paper Trade tab can show strategy matches)
4. Click the **"Paper Trade"** tab
5. Review the matching strategy chips — these are strategies from the library whose conditions the current evidence satisfies
6. Adjust quantity, entry price, stop-loss, and target as needed. Defaults are:
   - **Entry**: current price from the opportunity score
   - **Stop-loss**: calculated from the evidence's support level (or 3% below entry)
   - **Target**: calculated from the evidence's resistance level (or 5% above entry)
   - **Quantity**: auto-sized for 2% portfolio risk per trade (₹2,000 risk on ₹1L capital)
7. The **Risk/Reward strip** shows risk amount, reward amount, R:R ratio, and the opportunity score
8. Click **"Place Paper Trade"** — the trade is recorded as OPEN in your journal with an AI Signal tag

### Intelligence badge in Journal

Trades originating from an opportunity card carry an **AI** chip next to the symbol in the Trade Journal (`/journal`). Hovering over the chip shows:
- Opportunity score at entry (e.g., Score: 78/100)
- Matched strategy (e.g., RSI Oversold Reversal)

### Strategy matching rules

The Paper Trade tab evaluates the following conditions against the loaded evidence:

| Strategy | Trigger |
|----------|---------|
| RSI Oversold Reversal | RSI < 35 |
| VWAP Breakout | Price > VWAP AND Volume > 1.5× avg |
| Support Bounce | Price within 2.5% of support AND RSI 30–55 |
| Volume Spike Catcher | Volume > 2× average |
| Mean Reversion | RSI > 68 (overbought) |

### How to test in demo mode

1. `npm run dev:all`
2. Go to `/opportunities` — 7 instruments are ranked
3. Expand **SBIN** (typically ranked with RSI Oversold signal)
4. Click "Why This Stock" — evidence loads (RSI ~28, below SMA20)
5. Click "Paper Trade" — RSI Oversold Reversal and/or Support Bounce should appear as matching strategies
6. Adjust quantity, verify the R:R strip updates, click "Place Paper Trade"
7. See confirmation screen, then go to `/journal` — SBIN appears with an **AI** chip

### REST endpoint

```
POST /api/paper-trade/quick
Body: {
  symbol: "SBIN",
  quantity: 10,
  entryPrice: 625.50,
  stopLoss: 612.00,
  target: 652.00,
  opportunityScore: 72,
  matchedStrategy: "RSI Oversold Reversal",
  signals: ["RSI Oversold", "Volume spike"]
}
Response: {
  success: true,
  data: {
    tradeId: "iq_...",
    symbol: "SBIN",
    quantity: 10,
    entryPrice: 625.50,
    stopLoss: 612.00,
    target: 652.00,
    status: "OPEN",
    intelligence: { opportunityScore: 72, matchedStrategy: "RSI Oversold Reversal", sourceFlow: "opportunity" },
    message: "Paper trade opened: 10 × SBIN @ ₹625.50"
  }
}
```


## 17. Performance Attribution

**What it does:** Answers "does Algo-X intelligence actually help?" by comparing trades sourced from the intelligence flow (Opportunity → Evidence → Paper Trade) against manually placed trades.

**Where:** Intelligence → Attribution (`/attribution`)

**Key metrics:**
- **Win Rate** — % of completed trades that were profitable
- **Avg P&L** — mean profit/loss per trade
- **Profit Factor** — sum of winners / sum of losers (>1 = profitable overall)
- **Avg R:R** — average risk-reward ratio from stored SL/target

**Score Bands:** Intelligence trades are grouped by the Opportunity Score at entry:
- 75–100, 60–74, 45–59, Below 45
- The question being tested: "Do higher-scored opportunities lead to better outcomes?"

**Sample-size warnings:** The page shows an evidence quality label on every group:
- Very low sample (<10): Directional only — don't draw conclusions
- Early evidence (10–19): Interesting patterns emerging
- Useful (20–49): Directional evidence worth noting
- Meaningful (50+): Strong personal evidence

**Demo mode:** Shows synthetic data clearly labelled SYNTHETIC DEMO. Use this to understand the UI before real trade data accumulates.

**How to test in demo mode:**
1. Enable Demo Mode (chip in AppBar)
2. Go to Intelligence → Attribution
3. You'll see pre-seeded synthetic data showing all score bands populated
4. The comparison section shows Intel Trades outperforming Manual Trades (illustrative)

**Important:** With fewer than 20 trades per group, treat all numbers as directional only. The goal is to accumulate 50+ intelligence-sourced paper trades over 30 market sessions before drawing conclusions.


## 18. Outcome Analysis (P2) — Attribution page, below the score-band table

**What it does:** Digs into *why* intelligence trades won or lost, using only completed intelligence-sourced paper trades.

- **Score → Outcome** — scatter of Opportunity Score at entry vs % return, plus a Pearson correlation. Positive = higher scores tend to return more.
- **Regime Performance** — results grouped by India VIX at entry: LOW (<15), NORMAL (15–20), HIGH (20–25), EXTREME (25+).
- **Strategy × Regime** — win rate / avg P&L per strategy within each regime, with a provisional best and weakest combo (needs 2+ trades each).
- **Holding Period** — outcomes bucketed by time in trade (intraday, 1–3d, 3–7d, 7d+) and average hold for winners vs losers.

**Endpoint:** `GET /api/attribution/outcomes?profile=amol`

**Data requirements:**
- New intelligence trades automatically record `vixAtEntry` and `marketRegime` at placement. Older trades are listed as "excluded" in the regime section rather than guessed.
- Holding period needs an `exitTimestamp` on the trade. Quick paper trades don't have a close flow yet, so trades without it are excluded and counted.
- An info banner shows until 20 completed intelligence trades exist; treat everything as anecdotal before that.

**How to test in demo mode:**
1. Enable Demo Mode, open Intelligence → Attribution, scroll to "Outcome Analysis".
2. Demo mode serves 22 synthetic trades (labelled SYNTHETIC DEMO via the page chip) through the same analysis code used for real data.
3. Check: scatter renders with green/red dots, all four VIX regimes have rows, strategy × regime lists combos, holding buckets are populated.
4. Place a paper trade from Opportunities (live mode) and check `profiles/amol/trades.json` gains `intelligence.vixAtEntry` and `marketRegime`.

---

## 19. My Stocks (V1 Step 2) — watchlist + shared daily snapshot

**What it does:** Lets you follow up to 25 NSE stocks and shows where each one stands (trend, momentum, day change) with a "Why?" drill-down. Numbers come from one shared daily snapshot (`data/snapshots/YYYY-MM-DD.json`) built from Yahoo daily candles for the union of all profiles' watchlists — so every user sees consistent numbers and each symbol is fetched once. Refreshes at 8:30 AM and 4:30 PM IST (Mon–Fri) and at startup if today's snapshot is missing.

**How to use:** Sidebar → My Stocks → type an NSE symbol (e.g. `INFY`) → Add. Click **Why?** for the plain-English summary and signals. "As of" shows the date of the last close used.

**Demo mode:** any valid-looking symbol works and gets deterministic synthetic candles (source shows `demo`). Unknown symbols are only rejected in live mode (Yahoo 404).

**What to test:** add/remove symbols; add an invalid one in live mode (expect "not found on NSE"); add the 26th (expect cap message); stop internet then add a valid symbol (it is added as "Waiting for data"); restart the server (list persists).

**Config:** none. Active profile defaults to `amol` (`localStorage.activeProfile`); real sign-up arrives in Step 7.

---

## 20. Demo vs Live data, and Portfolio holdings

**Separation:** Demo mode shows sample data only (sample trades, sample holdings SBIN/TCS/INFY/RELIANCE/ICICIBANK, synthetic prices). Live mode shows only your real data and starts empty. They are stored in separate files (`*.demo.json`) and separate snapshot folders. Toggling the AppBar chip resets feeds and caches; if a live source is unavailable you now see an error or empty state, never sample data.

**Portfolio holdings:** Portfolio → "My holdings": enter symbol, quantity and average buy price → *Add / update*. Click a holding chip to edit it; the ✕ removes it. Health, sector concentration and P&L are computed from the daily snapshot (as of last close).

**Test:** Live → Portfolio is empty; add a holding (e.g. INFY 10 @ 1400) and it appears with real price. Invalid symbol is rejected in live. Switch to Demo → sample holdings appear; switch back → your live holding is intact and no sample trades show in Journal/Attribution.

---

## 21. Paper portfolio, in-app help, Sector Heatmap fix

**Paper portfolio (Trade Journal page):** practice with virtual money (profile capital, default ₹1,00,000). *New paper trade* → symbol, quantity, optional price (blank = current market price), stop loss, target, notes. Each row (and each open position) has ✓ sell/close, pencil edit, bin delete. Summary cards show cash, invested, open P&L, realised P&L and total return. Rules: long-only; cannot spend more than available cash; stop loss must be below and target above entry; no brokerage/taxes/slippage. Data is stored in the same profile trades file as the rest of the Journal (`trades.demo.json` in Demo mode, `trades.json` in Live), so Attribution picks these trades up as "manual".
API: `GET /api/paper/portfolio`, `POST /api/paper/trades`, `PUT /api/paper/trades/:id`, `POST /api/paper/trades/:id/close`, `DELETE /api/paper/trades/:id` (all take `?profile=`).

**In-app help:** every main page has a collapsed "How … works" panel at the top (what it is, how to use it, how it helps, limits). Text lives in `client/src/components/Help/helpContent.js` — update it when behaviour changes. The Scanner panel explains Watch (re-scan every 2 min; alerts via on-page feed, browser notification, Telegram) and the Radar panel explains order-book imbalance.

**Sector Heatmap:** Demo shows sample sectors. Live uses Kite stock quotes when connected, otherwise real sector-index changes from Yahoo Finance (no stock drill-down). Failures now show an error with a Refresh hint instead of "Loading…" forever.

**Test:** Live → Journal: buy INFY ×5 at market, edit the stop loss, sell, check cash/realised P&L, delete the trade and confirm cash restores. Try an unknown symbol (rejected) and qty too large (cash error). Heatmap: both modes show tiles. Open each page and expand the help panel.

---

## 22. Today screen (V1 Step 3)

**What it does:** the home page answers "what should I know this morning?" in one scroll: a market strip (NIFTY, BANK NIFTY, India VIX regime), then *N of your stocks need attention* (each with what changed and a **Why?** drill-down), then *M of your stocks — nothing material changed*, then up to 3 research candidates from outside your list. A stock needs attention only on a HIGH or MEDIUM change (RSI zone extreme, trend flip, MACD flip, volume spike) between the previous close and the latest close; LOW changes are shown under a stock but never surface it alone.

**How to use:** open the app (Today is `/`). Add stocks first in My Stocks — an empty list shows an "Add stocks" prompt. Click **Why?** for the summary and signals. "Close of X vs Y" shows exactly which two days were compared.

**Demo mode:** works without Kite. Synthetic candles are deterministic, so the same symbols give the same changes (e.g. SBIN → RSI into extreme oversold). Market strip uses Yahoo Finance in both modes.

**What to test:** empty list → prompt; add SBIN/INFY/TCS → one needs attention, two are "unchanged"; remove all; add an unknown symbol in live mode; stop the backend and expect the Retry banner.

**Config:** none. API: `GET /api/today?profile=<name>` — besides `needAttention`, `unchanged`, `pending` it returns `unchangedCount`, `asOf` (latest close compared) and `previousAsOf` (the close before it) (Step 4). Research candidates exclude stocks already on your list. Snapshots written before this step are refreshed automatically on first load.

## 23. Per-profile Telegram brief (V1 Step 5)

**What it does:** at 9:00 AM IST Mon–Fri each profile with Telegram enabled gets a brief built from its own watchlist: market line, stocks needing attention (HIGH/MEDIUM changes only, max 5), count of unchanged stocks, up to 3 research candidates. If nothing material changed it sends one short line instead. Empty watchlist: nothing sent. Plain price moves never trigger a message.

**How to use / test in demo mode:** open `GET /api/today/brief-preview?profile=amol` to see exactly what would be sent without sending. Add SBIN/DIXON to My Stocks to see the 'material' version; an all-unchanged list shows the 'quiet' version.

**Config:** profile `config.json` `trading.notifications.telegram` (`enabled`, `botToken`, `chatId`).

## 24. Trust audit (V1 Step 6)

**What changed:** every page now ends with the footer "Market intelligence for research. Not investment advice." VIX regime text (Today, Telegram brief, demo brief) now describes volatility instead of claiming trading edge or giving sizing instructions. Attribution no longer says the score "has predictive value" from small paper samples. Remaining win-rate / Sharpe / profit-factor figures live only in Advanced pages and are labelled illustrative, simulation, synthetic, or are computed from your own paper trades.

**What to test:** open any page and check the footer; Today regime line in demo shows "Volatility is in its normal range."

## 25. Sign-up, usage events and deployment (V1 Step 7)

**Sign-up:** in a production build the first screen asks for a name and an invite code (no password - trusted-tester scope). A new name creates a paper-trading profile (optionally pre-filled with RELIANCE, TCS, INFY, HDFCBANK, SBIN); an existing name signs back in. Click the name chip in the top bar to switch profile. Dev builds default to `amol`.

**Server config:** set `INVITE_CODES=code1,code2` in `.env`. If unset, sign-up returns 503 (disabled). Sign-up is rate-limited to 10 attempts per IP per hour. API: `POST /api/access/signup {name, inviteCode, sampleWatchlist}`.

**Usage events:** the app records `today_opened`, `why_clicked`, `stocks_added`, `stocks_removed`, `signed_up`, `signed_in`, `feedback_clicked` to `profiles/{name}/usage.jsonl` via `POST /api/events`. Run `node scripts/usage-summary.js` for days active, D1/D7 return, watchlist size and event counts per user.

**Feedback:** set `REACT_APP_FEEDBACK_URL` (e.g. a Google Form) when building the client to show a 'Send feedback' link in the footer.

**Deploy:** `Dockerfile` builds the client and runs the Express server on one port (API, Socket.io and UI on the same origin). Set `PERSIST_DIR=/var/data` and mount ONE disk there: the entrypoint links `/app/profiles` and `/app/data` into it (snapshots power 'what changed' and must persist). See §26. Use an always-on host (Render/Railway/Fly), not serverless. `/health` is the uptime-monitor endpoint. Profiles are copied to `data/backups/YYYY-MM-DD` daily at 2:00 AM IST (last 7 kept). Do not bake `.env` / `.kite_token` into the image; pass env vars on the host (`DEMO_MODE=true` is fine for a Kite-less deploy, though the demo toggle in the app can also be used).

**What to test:** wrong code -> error; right code + new name -> lands on Today with the sample watchlist; same name again -> signs in; check `profiles/<name>/usage.jsonl`; run the usage summary. Remaining before wider release: actually deploy and check Yahoo works from the host's IP, write the 10 post-use feedback questions into the form.

### 25b. Sign-out, guest access and public deploy (Step 7 fix-up)

- **Sign out / switch:** click your name chip (top bar). It signs you out and shows the sign-in screen (also in dev, where you otherwise default to `amol`).
- **Guest:** the sign-in screen has "Just let me explore" - creates a throwaway `guest-xxxxxx` profile with a sample watchlist, no code. Disable with `GUEST_ACCESS=false`. Capped at 500 guests.
- **Dev:** with no `INVITE_CODES` set, name-only sign-up is open locally; in production it needs `INVITE_CODES`.
- **Mode toggle:** the LIVE/DEMO chip switches the *whole server*. If the backend is down you now get an alert instead of silence. On a public server set `LOCK_DEMO_MODE=true` so visitors cannot flip it.
- **Public demo deploy:** `deploy/render.demo.yaml` is the DEMO Blueprint (`DEMO_MODE=true`, `LOCK_DEMO_MODE=true`, guests on); `render.yaml` is the real-user VALIDATION Blueprint (§26). Push the repo to GitHub, Render > New > Blueprint, pick the repo; the URL it gives you is the public app. Railway/Fly work with the same Dockerfile and env vars.

## 26. Validation environment (real users, real data) - deploy & verify

**What it is:** `render.yaml` = invite-only server with `DEMO_MODE=false`, no Kite credentials needed (Yahoo daily data only; ticker/strategy/radar/scanner/alerts stay off), `LOCK_DEMO_MODE=true`, `GUEST_ACCESS=false`, one persistent disk at `/var/data` (profiles + data). Demo server: `deploy/render.demo.yaml`. Never use the demo server for real users.

**Per-profile token:** sign-up returns a random secret kept in the browser (`X-Profile-Token`); the server (when `NODE_ENV=production`, or `PROFILE_AUTH=true`) refuses any request naming a profile without its token. A taken name cannot be re-used from another browser (409); lost browser = admin deletes `profiles/<name>/auth.json`. In this mode profile list/create/delete/import/export, orders, strategies, alerts, scanner-watch and Kite auth endpoints are closed; read-only market data stays public.

**Deploy steps:** Render > New > Blueprint > this repo (uses `render.yaml`); set `INVITE_CODES` (and optional `REACT_APP_FEEDBACK_URL`) in the dashboard. Check `GET /health`: `mode:"live"`, `profileAuth:true`, `snapshot.symbols` > 0.

**Cloud data test (do this first):** in the Render shell run `node scripts/yahoo-probe.js 100 4` - prints success rate, HTTP errors, latency percentiles (exit 1 if < 95%). Then add a few stocks in the app, restart the service, and confirm `/health` still shows the snapshot (persistence) and Today shows the same 'as of' date.

**Freshness:** Today shows a yellow 'Data delayed' banner when the newest daily close is 3+ weekdays old or a refresh failed for your stocks. Daily state uses completed closes only (today's forming candle is dropped before 16:00 IST).

**Usage events (new):** `my_stocks_opened`, `attention_item_opened`, `return_session`, `attention_useful_yes/no`, `would_have_noticed_yes/no` (the 'Was this useful?' prompt inside an opened attention item). `telegram_linked` is whitelisted but not emitted yet (see handover).

## Updated interface (DS01–05; feature branch, pending acceptance)
Use the menu button to expand/collapse the desktop sidebar or open mobile navigation; the theme icon switches light/dark mode and persists locally. Today prioritises your watched stocks and distinguishes reported events from unverified coverage; My Stocks preserves add/remove and Why? details. Tables can scroll horizontally on small screens. Advanced tools remain reachable. Daily-data mode may not support scanner/radar/alerts. Development-only `/design-system` shows sample UI components, not live market data. See `.plans/DS06_VALIDATION.md` for pending checks.

## Market data and broker (feature branch)
Settings → Market data preferences: choose heatmap display refresh, manual default; only verified configured owner can change server background cadence and enable radar/alerts. Today → Zerodha Kite: optional separate read-only broker session, connect via official login, read holdings on demand and disconnect. App profile sign-in is independent; no real trading through this connection. Broker disabled until configured; expiry shown in IST. Incomplete watchlist coverage is explicitly labelled. Mark briefing reviewed to record a meaningful pilot review. No public release yet.

## Current connection and planned self-service onboarding
The user reported local read-only Zerodha connection working after setup diagnostics. Currently administrator configures application credentials and owner profile; use `npm run broker:check` and Today/Settings → Check again / Connect Zerodha. Do not use old auth.html. Google/email, public self-service accounts, holdings CSV/Excel import, approved multi-user connection and admin controls are planned in MASTER_ROADMAP, not yet available. Manual watchlist works independently. No actual trading.

## Developer verification (QA02)
Run `npm ci`, `npm ci --prefix client`, and `npm run verify:local` from the repository root. The verification script stops on JavaScript parse failures and uses strict frontend test/build settings. Baseline GitHub Actions run 49548506209 succeeded; confirm the latest branch CI, then follow `.plans/QA01_RUNTIME_ACCEPTANCE.md` for manual browser and runtime checks. These tests do not require real broker credentials or deployment. Self-service onboarding remains planned, not released.
