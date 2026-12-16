# EquitySaar

India-first personal equity research: understand what changed in your stocks, why it matters, and what deserves review. Formerly Algo-X. Research only; no real order execution or public pilot is authorized.

## Current development capabilities (not separate products)

| Mode | What you can use | Requirements |
|---|---|---|
| Local demo | Today, My Stocks, Portfolio, virtual paper ledger, sample data, existing advanced screens | Node/npm; no Supabase, MongoDB or broker |
| Local daily research | Same legacy workspace with daily market data where available | Internet/provider availability; broker optional |
| Account preview | Verified Supabase email/password login, refresh, sign-out | Separate development Supabase project; confirmed test account |
| Synthetic workspace demo | Manual holdings, watchlist, CSV preview and import | Built UI; separate fixture on :5191; synthetic data only |
| Persistent development workspace | Same manual/CSV workspace backed by Supabase | [Explicit development acceptance](docs/SETUP_AND_CONFIGURATION.md#persistent-development-workspace); off by default |
| Hosted multi-user workspace | Public/private pilot accounts | Full release gates; not enabled |

## Quick start

Use Node 26.15.0 (primary) or 24.24.0, npm 11.21.3. The active integration branch is `ds01-ds06-ui-transformation`.

```sh
git clone https://github.com/Amonaval/zerodha-algo.git
cd zerodha-algo
git switch ds01-ds06-ui-transformation
npm ci
npm ci --prefix client
```

Copy `.env.example` to `.env` **only if absent**. Set `APP_AUTH_MODE=legacy`, `DEMO_MODE=true` for sample research (false for daily data), and leave broker, orders, strategy engine and Telegram flags disabled. Do not change modes or test writes against valuable existing data; use a disposable checkout or browser fixture.

```sh
npm run dev:all
```

Open http://localhost:3000; backend health http://localhost:5000/health. Production-style local legacy run: `npm run build && npm start`, then http://localhost:5000.

## Transitional account testing

Create a separate development project in Supabase, disable new sign-ups/anonymous sign-ins, enable email and confirmation, and create one manually confirmed test user with a strong password. No SMTP or Google setup is needed. Follow [account setup](docs/SETUP_AND_CONFIGURATION.md#phase-1-account-preview). The existing /account section and isolated fixture are transitional testing surfaces, not the intended login destination. Existing data is not linked or migrated. The [roadmap](.plans/MASTER_ROADMAP.md) defines the final same-dashboard guest/verified experience and optional Zerodha. Latest application CI is red; consult current state before claiming readiness.

## Verify and learn

```sh
npm run verify:local
npm run test:e2e:install --prefix client
npm run test:e2e --prefix client
```

Browser tests use isolated mock/sample data. Never run real provider/order/notification tests without approval.

- [User guide](docs/USER_GUIDE.md) — each available workflow, expected results and limitations
- [Setup & configuration](docs/SETUP_AND_CONFIGURATION.md) — modes, environment variables, Supabase, Zerodha
- [Validation guide](docs/VALIDATION_GUIDE.md) — manual acceptance, automated checks and release blockers
- [Knowledge base](docs/KNOWLEDGE_BASE.md) — architecture, feature map, troubleshooting, decisions and next steps
- [Developer guide](DEVELOPER_GUIDE.md) · [Architecture](ARCHITECTURE.md) · [Security](docs/SECURITY_AND_RELIABILITY.md)
- [Current state](.product/01_STATE.md) · [Roadmap](.plans/MASTER_ROADMAP.md) · [Next mission](.product/03_NEXT_MISSION.md) · [CI evidence](.plans/DS_IMPLEMENTATION_LOG.md)

Do not commit passwords, provider credentials, profile data or database exports. Preserve original files and backups. See repository license where present; working brand and provider redistribution rights require review before release.
