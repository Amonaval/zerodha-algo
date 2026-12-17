# EquitySaar founder review

Work only on `temp/fcf-integration`. Baseline `8885cfa` passed [verification and browser CI](https://github.com/Amonaval/zerodha-algo/actions/runs/50091862656). Check the exact integration SHA in Actions. Founder acceptance, activation and release remain open.

## What to review

- **Today → My Stocks → Portfolio → Scanner.** Use the same dated close across screens. Three INFY at ₹100.25, closing at ₹1,200 after ₹1,250, should show ₹300.75 invested, ₹3,600 value, ₹3,299.25 unrealised and −₹150 (−4%) today. Check stale and partially covered cases separately. Undated broker prices and unadjusted movements carry distinct labels.
- **Ownership.** All, Owned (manual or CSV) and Broker are the three stock filters. Remove a manual holding and confirm its follow and broker record survive. Confirm overlapping exchanges explicitly. Settlement discrepancies require review. KKCL and SILVERBEES test additions are synthetic.
- **Settings.** Review a read-only report, refresh, check missing rows, disconnect, then switch identities. Reconnect after a server restart. [Broker session details](docs/BROKER_MULTI_USER.md). Orders and positions never become delivery holdings. Real execution stays denied.
- **Persistence.** Reopen a saved price strategy in Backtesting. Check profile preferences, alerts, paper trades, virtual portfolios and the one-time browser import. Preserve the source backup.

## Verification boundary

Use [setup](docs/SETUP_AND_CONFIGURATION.md) with Node 26.15.0 and npm 11.21.3. The local gates are `npm run verify:local` and `npm run test:e2e --prefix client` with Chromium. For the disposable PostgreSQL test use `sh database/tests/transfer-recovery.sh` as a non-root user with PostgreSQL tools on PATH. Its extra transfer guards are test-only.

Local offline verification covered 146 backend tests, 150 frontend tests, lint, incremental types, production build and 27 of 27 Chromium journeys. PostgreSQL 17.12 passed RLS, concurrent import, restart, restore and replay. The client revalidated the reviewed connection and reused one symbol request across four views. Replacing the report triggered a new read.

The founder already applied `m2_rules.sql`. No production schema or configuration changes were made. Real account persistence, approved market access and the live broker redirect remain outside fixture evidence. Check the latest dependency audit before release. Production dependencies had six moderate backend findings through KiteConnect and node-cron, and none in the client. Neither full dependency tree had high or critical findings. No dependency changes.
