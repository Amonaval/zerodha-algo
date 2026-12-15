# EquitySaar user guide

Start with [setup](SETUP_AND_CONFIGURATION.md). This guide describes the currently implemented local workspace and separate account preview. Planned hosted features are explicitly marked. Use a disposable sample profile for verification; no real trades or sends.

## First session: local research workspace
1. Start legacy mode and open http://localhost:3000 (or :5000 for built UI). Use the displayed profile access form or guest option if enabled. Development may have an existing active local profile; it is not a Supabase identity.
2. Select demo/sample mode for practice or daily-data mode for research. Confirm the server mode before trusting values. Do not switch an important portfolio just to test.
3. Open **My Stocks**; enter an NSE symbol such as INFY, then Add. Watchlist cap is 25. A symbol may be pending, unavailable or have a dated cached price. Removing a symbol removes it from the watchlist, not necessarily a holding.
4. Open **Today**; inspect Tracked, Needs review, No material change and Incomplete coverage. Expand Why? to see the reason/evidence. Read the source and close date; incomplete comparison is not a quiet day. Use available explicit review/usefulness controls; reading a page alone is not a completed review.
5. Open **Portfolio**; add a symbol, quantity and average buy price using Add / update. Editing the same symbol replaces its stored holding; this is not transaction-lot accounting. Test quantity change, reload and remove in a sample profile. Review concentration, health and P&L with coverage caveats. Missing prices are not verified live valuations.
6. **Discover / Research priority** surfaces candidates and reasons, not buy/sell instructions. Check market source and evidence. Intraday tools may be unavailable in brokerless mode.

## Screen reference

| Screen / route | Use | Important limitation |
|---|---|---|
| Today / | Daily attention, evidence, brief, market context | Snapshot availability; incomplete coverage explicit |
| My Stocks /my-stocks | Add/remove tracked NSE symbols; Why? | 25 symbols; not holdings |
| Portfolio /portfolio | Manual holdings, research analytics, virtual paper ledger | Not tax lots or broker reconciliation |
| Discover /opportunities | Research priority and reasons | Not a prediction or trade instruction |
| Settings /settings | Profile, mode-related controls, optional broker diagnostics | Legacy profile selector / mock paper summary not hosted-safe; use actual portfolio ledger for paper totals |
| Dashboard /dashboard | Inherited market/indicator display | Live broker-dependent features disabled in daily mode |
| Stock filter /filter | Legacy condition filtering | Data source and coverage dependent |
| Strategies /strategies | Inspect inherited strategy definitions | Do not activate automation; no verified historical win rates implied |
| Trades /trades, Journal /journal, Attribution /attribution | Inspect historical or virtual trades and statistics | Demo and live mode distinctions; legacy data may be incomplete |
| Radar /radar, Scanner /scanner, Heatmap /heatmap | Inherited research views | Intraday provider-dependent; do not enable background sends |
| Alerts /alerts | Inspect rule UI | No live notifications during testing |
| Backtesting /backtest | Inspect inherited simulations | Synthetic data/illustrative results are not investment evidence |

## Virtual paper portfolio
Use the paper ledger within Portfolio to create, edit, close and delete virtual positions. Confirm quantities, prices and realized P&L after reload. No exchange order is placed. Test in a sample profile with known entry/exit prices. See [validation guide](VALIDATION_GUIDE.md) for the ₹14 regression fixture. Do not infer a real account balance from the legacy Settings summary.

## Optional Zerodha (local owner proof of concept)
The Today/Settings broker card shows availability and diagnostics. Configure the isolated read-only connection only if authorized, then Connect and complete the provider flow. Use Check again if unavailable; Disconnect when testing is complete. The broker is optional for daily research and is separate from app login. Existing owner connection was user-reported working; multi-user approval and independent end-to-end verification are outstanding. [Setup details](SETUP_AND_CONFIGURATION.md#optional-zerodha).

## Separate Supabase account preview

The persistent account workspace starts with **Today**. It combines your saved holdings and My Stocks without counting the same symbol twice, ranks owned stocks by recorded acquisition cost, and lists watch-only stocks separately. Filter to holdings, not followed or watchlist only; select Track stock to add a holding to My Stocks (25-stock limit), or navigate to Holdings/CSV/My Stocks below. An empty account shows onboarding links. The workspace receipt time is the device clock, not a market timestamp. Market coverage is unavailable until an approved observation source is connected; no daily movements or material events are evaluated. Legacy Today remains a separate experience.

Follow the [Phase 1 setup](SETUP_AND_CONFIGURATION.md#phase-1-account-preview). At http://127.0.0.1:5000/account, enter the test user's email/password, sign in, refresh and sign out. Wrong credentials are rejected. Without configuration a disabled state is shown. Session lasts at most one hour and ends on process restart. Google and email code are optional/deferred; password recovery and public registration are pilot requirements.

The real Account verified screen remains locked by default. After the [persistent development checks](SETUP_AND_CONFIGURATION.md#persistent-development-workspace) pass, the same workspace can be enabled with real Supabase storage in the loopback preview. A separate synthetic development fixture now demonstrates the future workspace (see setup below); it is not connected to Supabase. Legacy financial data is not automatically linked to a matching email/name.

## Development workspace (synthetic preview)
Follow [setup](SETUP_AND_CONFIGURATION.md#synthetic-workspace-demo). Sign in as Alice, add a holding (NSE symbol, quantity and average buy price), edit or remove explicitly, and Track to add to My Stocks. The manual holding is a position record, not an order or tax lot. For import choose a CSV file (look for the loaded filename or an inline error), or paste exact columns `symbol,quantity,avgPrice`; use sample CSV if desired. Preview shows valid-format rows and issues; confirm only if there are no issues. Existing symbols or duplicates block the entire batch. Excel can export UTF-8 CSV; direct XLSX is not available yet. Reload and switch to Bob to see separate synthetic data. Restarting the fixture clears it. No current prices, returns, broker or Today intelligence are fabricated.

## Optional broker connection in the account workspace
The actual development workspace displays provider approval required; manual/CSV remains available. Try the explicitly synthetic Connect demo broker flow in the separate fixture, then Preview demo holdings and Disconnect. No real broker records are imported. See [multi-user broker guide](BROKER_MULTI_USER.md).

## What's new and what's next
Modernization improved the runtime, build, shell, query caching, and automated regression/security controls; not every mission changed UI. Password sign-in is now implemented, with mock CI verified. Real login remains user acceptance. Hosted account storage, data isolation, import/onboarding, approved multi-user broker, richer daily intelligence and visual polish follow the [roadmap](../.plans/MASTER_ROADMAP.md). No production launch is implied.
