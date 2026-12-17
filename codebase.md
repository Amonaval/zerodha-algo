# Codebase — read relevant rows, then source
React/Vite/MUI, React Router, TanStack Query; Express, pinned Node 26 primary/24 compatibility; file profiles and Supabase.

| Area | Existing implementation to reuse |
|---|---|
| Shell/identity | client/src/App.jsx, services/CommonIdentity.jsx, components/Access |
| Private storage | backend/workspace/rules-contract.mjs (also used by browser validation), services/privateQuery.js, PrivateQueryProvider, browserWorkspace.js, scopedHoldings.js, scopedPersonal.js, accountWatchlist.js, lifecycle.js, account/api.js, backend/workspace/profile.js |
| Today | components/IntelligenceHome/IntelligenceHome.jsx, account/TodayBrief, MarketPulse, Attention, CompanyEvents, BriefReview; backend/services/today.service.js, change-detection.service.js |
| My Stocks | components/MyStocks/MyStocks.jsx, services/useInvestmentResearch.js, account/effectiveInvestments.js, backend/controllers/watchlist.controller.js; preserve Why? |
| Portfolio | components/Portfolio/PortfolioIntelligence.jsx, VirtualPortfolios; account/PortfolioSummary, portfolioCostMath; backend/services/portfolio-intelligence.service.js, utils/portfolio-model.mjs, utils/portfolio-returns.js |
| Shared data | backend/services/observations.js, daily-cache.js, free-market-data.service.js, snapshot.service.js, evidence.service.js, utils/market-state.js, today-coverage.js; market-preview/service.js (approved file source) |
| Research | backend/services/morning-brief.service.js, opportunity.service.js, heatmap.service.js, scanner.service.js, radar.service.js; corresponding UI and scopedResearch/scopedRadar |
| Auth/storage | backend/hosted-auth/{app,local-section,provider}.js, backend/workspace, database/schema, database/tests/workspace-rls.sql |
| Broker | backend/broker-preview, services/profile-broker.service.js; services/brokerStocks.js, Settings/BrokerConnection, ScopedBrokerConnection, account/BrokerPreview |
| Runtime/test | backend/server.js, scripts/start-account-dev.cjs, scripts/verify-local.sh, backend/tests, client/e2e/parity.spec.js, canonical-account.spec.js, workspace.spec.js, .github/workflows/verify.yml |

Relative client component/service/account paths start at client/src. Inspect call sites and tests. Search before creating. [Setup](docs/SETUP_AND_CONFIGURATION.md), [rules](RULES.md).
