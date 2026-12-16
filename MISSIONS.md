# Missions — current state and ordered roadmap
**NOW: M3R, restore one product. M4 frozen.** Baseline 8f0fddd, [CI 49846414433](https://github.com/Amonaval/zerodha-algo/actions/runs/49846414433): 8/8 jobs, 103 backend, 107 frontend, 17 browser tests passed. Founder acceptance FAILED: legacy guest/named have rich research, browser/Supabase lack it but have newer private tools; internal links/logout reload. M1–M3 engineering candidates only, not product acceptance.

## M3R — one consolidated batch
1. Inventory both old/new capabilities, routes and storage; write golden parity scenarios for all four modes first. No feature expansion.
2. Reuse backend snapshot/evidence/market-state/free-market/brief/heatmap/scanner services. Shared per-symbol/dataset/source/session/version cache, dedup, stale/failure/coverage, bounded approved universe (initial ≤500), rate budget. No alternate account market engine or frontend provider calls.
3. Unify Today/My Stocks/Portfolio/Discover/scanner/filter/heatmap/radar and other baseline screens; retain legacy Why?/research plus daily pulse, virtual portfolios, preferences, CSV, paper, rules and transfer. Inject private storage adapters, share calculations. Explain feed limitations identically; never bypass private security.
4. React Router internal navigation; safe logout/identity/cross-tab transitions clear or abort private queries/sockets. External auth/broker redirects excepted.
5. Verify same inputs/snapshot give same features/analytics for legacy guest, named, browser, account A/B; actual rendered evidence, financial correctness, overlapping requests fetch once, fresh hits zero, no UI provider calls or internal reload, private isolation. Whole-diff review, local checks, one milestone CI, one founder acceptance. Prefer one batch, max target 3 iterations; stop/report blockers.

## Roadmap — no parallel new feature programs
| Stage | Outcome and exit gate |
|---|---|
| M3R | All parity/SPA/cache/security/finance scenarios + combined founder acceptance |
| M4.1A | Approved staging delta, transfer receipt/concurrent CRUD, A/B persistence across restart/second browser, backup/restore, broker consent/reconciliation and provider rights |
| M4.1B | Approved feed/calendar/budget, adjusted history/corporate actions, comparable benchmark/cashflow, coverage; measure cached Today p95 <500ms and dashboard <2s targets; security/privacy/regulatory review |
| M4.2 | Approved 5–10 users / 30 days; measure investor outcomes, actual cost; founder go/no-go |
| M5 (conditional) | Choose ONE pilot-proven need: thesis/review, fundamental valuation, longitudinal benchmark or evidence summaries; source/cost feasible |

No deploy, live provider/cloud mutation or real order without approval. [Detailed gates](docs/VALIDATION.md).
**Closure record:** exact SHA, tests, visible outcome, unresolved limits, next action once per batch here. 16 Dec docs reset preserves history in [archive](archive/2026-12-16/INDEX.md); no runtime change. Next M3R, not M4.
