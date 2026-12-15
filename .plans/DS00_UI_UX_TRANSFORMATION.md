# DS00 — UI/UX transformation audit and design direction
Date: 2026-12-15. Source baseline: 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Status: static source audit complete; visual baseline and runtime verification pending DS01. No application behaviour changes.

## Decision
Retain Material UI v5 and existing React/CRA stack for now. No framework migration without a demonstrated blocker. Build a premium, calm, compact financial workstation using a product-owned theme and shared components. Adopt ECharts for analytical charts only after parity and licensing/compatibility checks; retain specialist charts where justified. Do not assume declared chart dependencies are actually used. Preserve all routes and capabilities. Today/My Stocks/Why are primary; advanced tools remain discoverable, mode-aware and collapsed. No new financial signals or trading functionality.

## Evidence and inventory
Recursive Git tree at baseline: 32 client/src files, no separate theme/design-system directory. App.js:70–86 is a small dark-only palette (primary #1976d2, secondary #dc004e); 284–293 permanent 240px drawer; 163–201 navigation; 342–359 route declarations. client/package.json:5–19 declares MUI, Emotion, Chart.js, react-chartjs-2, Recharts and Lightweight Charts; Recharts imports confirmed in Dashboard, Backtest, TradeJournal and pages/OutcomeAnalysis. Chart.js/Lightweight actual usage not established; inspect before removing. Source-only observations, not screenshots.
IntelligenceHome.js (791 lines): local semantic hex colours (106,520–527), numerous cards, legacy detail sections, local evidence interactions; MyStocks.js:23–54,129–137 inline row formatting and expandable evidence. Backtest.js:29–92 local MetricCard; Dashboard.js:99–184 separate metric cards/hardcoded chart tooltip colours; Portfolio/PortfolioIntelligence.js:27–35 SummaryCard; TradeJournal.js:31–38 StatCard. These are reusable pattern candidates, not proof of visual defects in a running browser.

| Route or surface | Design action |
|---|---|
| Access/SignIn | Clear invitation flow, accessible forms, sample vs live identity |
| / Today | Priority-first hierarchy, compact market context, coverage and source dates; preserve usefulness instrumentation and legacy detail |
| /my-stocks | Dense accessible table, add/remove states, shared stock identity and evidence |
| /portfolio | Consistent holding-health metrics, holdings editor, analytical charts only with existing data |
| /opportunities | Explainable Research Priority, evidence and unavailable state; no buy/sell implication |
| /scanner, /radar, /heatmap, /filter | Group under Discover/market tools; mode-aware controls and table/heatmap hierarchy |
| /alerts | Accessible editor, unavailable mode messaging |
| /strategies | StrategyBuilder and StrategyLibrary; preserve simulation and broker boundaries |
| /backtest | Recharts equity/monthly P&L parity, costs and simulation disclosure |
| /journal, /trades | TradeJournal, PaperPortfolio, TradeHistory; preserve CRUD, filters, CSV, virtual money distinction |
| /attribution | Attribution and OutcomeAnalysis, evidence and denominators |
| /dashboard | Legacy trading dashboard, accessible from Advanced |
| /settings | Settings, TelegramSettings, profile controls; do not imply broken integrations work |
| Shared/secondary | ProfileSelector, PageHelp/helpContent, PaperTradingDashboard (verify reachability), HoldingsEditor, PaperPortfolio; no deletion without user approval |

## Proposed design contract (validate visually in DS01)
- Typeface: self-hosted Inter (verify OFL and include license); system fallback. Tabular numbers for financial figures. Base 14px desktop/16px form inputs on small screens; captions 12px, page title 24px, section title 16–18px. Avoid oversized KPI text.
- Light: canvas #F6F8FA, surface #FFFFFF, text #17212E, muted #526173, border #DCE3EB, accent #2457C5. Dark: canvas #10151D, surface #171E28, text #E5EBF3, muted #A5B1C2, border #303B49, accent #8BB4FF. Positive/negative/attention/unknown distinct from selection; use labels/icons as well as colour. Test contrast (WCAG AA), do not treat candidate hex values as approved.
- Spacing 4/8/12/16/24/32; radius 6–10; minimal shadows, thin dividers, restrained cards, no decorative gradients. Compact/comfortable table density, right aligned numeric cells, consistent INR and dates (IST).
- Proposed shell: Today, My Stocks, Portfolio, Discover, Alerts; collapsible Advanced; Settings; desktop collapsible rail, mobile temporary drawer. Preserve deep links and keyboard focus. Mode and data status always legible.
- Proposed modules client/src/design-system/{theme,tokens,formatters,components,charts,playground}; split only when useful. MUI theme component overrides first (Button, Paper, Card, TableCell, Chip, TextField, Dialog, Tooltip, focus); shared PageHeader, Section, MetricCard, FinancialTable, StockIdentity, PercentChange, DataStatus, EvidencePanel, ChartContainer, Empty/Error/LoadingState and SimulationLabel. Avoid wrappers that add no semantics.
- ECharts evaluation: one shared adapter with responsive resize/disposal, theme-aware tooltip/axis/legend, accessibility alternative, no new data or synthetic values in live mode. Migrate equity/P&L and analytical charts only after matching units, series, tooltip values and empty states. Heatmap area must have a disclosed meaningful metric; no fabricated weights. Retain existing charts until parity verified.
- Playground: both themes, compact/comfortable tables, mobile layouts, zero/null/negative values, delayed/partial/missing data, errors, focus, long labels. Internal/demo only; no real profile data.

## Missions and effort (one commit each)
DS00 Medium — inventory and plan (this commit). DS01 High — capture before screenshots at 1440/768/390 widths, verify current build, establish theme/tokens/shared primitives and playground; validate representative Today/My Stocks samples before migration. DS02 High — responsive shell/navigation/sign-in, preserve routing/profile/demo access. DS03 High — Today/My Stocks/Why, coordinate AX01 truthful intelligence states (separate backend commit if needed); no false quiet day. DS04 High — portfolio/Discover/scanner/radar/heatmap/filter/alerts, mode awareness and chart parity. DS05 High — strategies/backtest/journal/trades/attribution/dashboard/settings, dependency cleanup only after usage verification, full visual and functional regression. Split a mission into explicitly numbered sub-missions before coding if too large; one coherent commit per resulting mission. No broad rewrite or dependency upgrades unrelated to goals.
AX02 concurrency/watchlist consistency; AX03–05 host data/persistence, security, pilot analytics remain pre-pilot gates. Run host feasibility in parallel when separately authorised. Pilot unchanged: 20–50 invited testers after smoke cohort; no deployment in DS00.

## Closure gates
For each implementation mission: production build and applicable tests, before/after screenshots in both themes at desktop/tablet/mobile, keyboard focus and contrast, loading/empty/error/pending/stale states, demo/brokerless mode checks, no financial calculation/API regressions, preserve links and telemetry. Record exact executed commands/results and any unrun checks. Update CLAUDE.md, current state, next mission, engineering index and user guide where affected; handover and release notes. Use one short-lived branch per mission, verify baseline and diff before push; no force push. DS00 static audit only: no local checkout/build/browser capability exercised, no screenshots, no visual signoff, no new packages. DS01 must establish visual baseline and verify chart dependency usage before implementing changes.
