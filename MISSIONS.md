# Missions — founder acceptance

Current branch `temp/fcf-integration` is limited to stabilizing the existing product. See [HANDOVER](HANDOVER.md) for R1–R6 evidence and open acceptance checks. Founder acceptance and release remain separate decisions. M4 activation and new capabilities remain on hold.

## Prior mission record

**Earlier result: M3R founder acceptance FAILED (real Yahoo research unavailable in all four modes). M4.1B engineering retained; M4 activation and further features frozen pending corrective acceptance.** Baseline 8f0fddd, [CI 49846414433](https://github.com/Amonaval/zerodha-algo/actions/runs/49846414433): 8/8 jobs, 103 backend, 107 frontend, 17 browser tests passed. Baseline founder acceptance FAILED: legacy guest/named have rich research, browser/Supabase lack it but have newer private tools; internal links/logout reload. M1–M3 engineering candidates only, not product acceptance.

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

## M3R evidence
Implementation `3983b618709b5b909509455b12ba7e5707928fdc` on `ffe897a` unifies the primary routes, daily observations, private adapters, exact portfolio math, CSV/portable backup and SPA identity changes. Local pinned verification passed 114 backend and 109 frontend tests, lint, types and build. All 23 Playwright journeys passed, including all four modes and two fixture accounts, no internal document reloads or external requests in the parity scenarios, cross-tab isolation, password recovery, native CSV, JSON backup, explicit copy and replay. No dependency or frozen migration changes. M3R head `a6cd561` passed [milestone CI](https://github.com/Amonaval/zerodha-algo/actions/runs/49971359255).

Disposable PostgreSQL 16 passed owner/anonymous RLS. The isolated transfer prototype rejected changed-payload replay, serialized import with concurrent owner CRUD, allowed another owner to proceed and preserved isolated quantities and receipts after restart and dump restore. No project delta applied. Synthetic observations and broker fixtures establish no live distribution or trading rights.

Founder review remains open. Repeat the same INFY basket in guest, named, browser and two accounts. For 3 INFY at ₹100.25 and the synthetic ₹1,200 close, expect ₹300.75 cost, ₹3,600 value and +₹3,299.25 unrealised. Review Today, Why?, research, portfolio, scanner, filter, heatmap and supplied depth. Save a basket, rules and practice trade. Preview a duplicate CSV, export and restore a backup, copy once into an empty account, then switch tabs and identities. Check for missing legacy tools, stale values and document reloads. Server-wide jobs and broker feeds require operator entitlement. Legacy file limits and journal edits remain distinct from the verified append/close contract. Staging, official consent, approved feeds, pilot and M5 remain gated.

## M4.1A offline checks only
Founder acceptance of M3R remains pending. The verification batch on `a6cd561` passed 115 backend and 109 frontend tests, lint, types, build and six Playwright parity journeys. A fresh browser login read the transferred stock and rejected the original session key. Delayed broker responses were discarded after logout and expiry. The repeatable PostgreSQL 16 recovery test verified concurrent owner writes, second-owner progress, receipt replay and restored money, dates and rules.

M4.1A remains open. After founder acceptance, review the authorized staging schema and migration history, approve and validate the project delta and repeat persistence checks there. Official consent, durable broker binding, instrument verification and provider rights remain outstanding. No runtime or staging changes in this batch.

## M4.1B offline preparation on a9671b0
Formal activation remains frozen. Shared observations now distinguish estimated IST sessions, coverage and refresh failures. Calendar exceptions are fixtures only. Stock comparisons need consecutive closes and action evidence. Adjusted histories retain dated intervals through compression. The shared model links returns only for continuous valuations with explicit boundary flows. Saved holdings support unrealised gains and constant-quantity moves. Actual realised gains and personal returns remain unavailable without reconciled records. Paper results stay separate.

In simulation all 500 symbols received a turn in nine 60-call windows despite persistent failures. Scheduled continuation requires separate budget and redistribution acknowledgements. The public route caches only generic data and stays credential-free. Provider rights, combined quotas across processes, authoritative NSE sessions, instrument and adjustment verification, security, privacy and regulatory clearance remain open alongside M3R and M4.1A. No staging, live feed, broker or deployment activity. No M4.2.

Loopback `scripts/benchmark-observations.js` measured the Today observations route with 100 warm requests at concurrency 10. The 67-stock demo took 322 ms cold and 120 ms cached p95. The seeded 500-stock file fixture took 500 ms cold and 142 ms cached p95. Wire sizes were 62,784 and 310,564 bytes with gzip. Both had zero warm source reads. Combined client/server RSS rose about 93 and 119 MiB respectively. These are local measurements only.

Founder review extends the M3R basket above. With consecutive synthetic closes ₹1,250 and ₹1,200, verify −₹150 and −4.00% for three INFY, the same cause and coverage in every identity and the unchanged cost and value. Remove a mark and confirm partial coverage with no total. Check a split from ₹100 to ₹52 suppresses the raw move and a verified ₹50 prior produces +4%. Check stale and failed refreshes suppress current comparisons and a successful refresh restores them.

Pinned local verification passed 124 backend and 110 frontend tests, lint, types and build. Thirteen Playwright parity and isolation scenarios passed on system Chromium before final history packing. Four affected journeys passed again afterward. Built guest entry to visible Today observations took 1.25–1.55 s across three entries. The five-identity development fixture measured 0.78–1.94 s from the entry action and 0.40–0.49 s on return before packing. These timings exclude initial access-page download. Storage and schema were unchanged. Prior disposable RLS evidence stands.

## M3R stabilization candidate
Founder reported missing real market observations after unification and unwanted app reloads. The public distribution gate and scheduled published snapshot were incorrectly the sole common data path. Retain M4.1B safeguards. The corrective candidate adds explicit loopback-only personal authorization, bounded on-demand requested symbol research, separate fixed local projection, persisted twice-daily acquisition windows, raw historical close charts and technical evidence, and same-session focus revalidation without dashboard remount. Public redistribution remains gated. No real-provider validation, full local checkout or founder acceptance is claimed. Continue only after CI and the founder's authorized environment confirm cold INFY acquisition, cache reuse, chart/Why, SPA state and private isolation. Unverified adjusted returns and broker depth remain unavailable; weekday calendar and single-process quotas are provisional.

## S1–S6 founder-directed stabilization
S1 candidate: compact canonical Today, separate unadjusted stock observations, independent volume coverage and timestamped sector snapshots. Preserve adjusted-return gates. S2 auth diagnostics, optimizer, provider audit and personal broker; S3 admin controls; S4 playground; S5 invitations and broker privilege; S6 integrated acceptance. Existing M4 activation remains frozen. Source candidates require verification; no live requests or cloud changes.

S2 source candidate: explicit identity failure messages, Vite startup discovery, rolling allowlisted Yahoo/cache/Supabase Auth/Kite preview diagnostics and canonical personal broker wiring. Actual provider and browser validation pending; legacy provider SDK logging is not yet comprehensive.

S3 candidate: local verified UUID-bound Admin Control Center, versioned allowlisted runtime switches persisted outside source, backend checks for request/schedule/provider and registration gates. Secrets, provider permissions and bootstrap identity are not writable. No Supabase mutation. Integrated verification pending.

S4 candidate: three reserved isolated browser sample workspaces use existing portable storage, seeded holdings/paper/virtual/rules, explicit reset, and the shared synthetic observation engine without switching server mode. Verified accounts must sign out first. Sample broker connections remain disabled. Browser verification pending.


S5 source candidate: one-time name-bound invitations, persistent explicit per-user broker grants, separate provider approval and own broker ID verification. No real member access granted by implementation alone.

S6 integrated source review: admin HTTP authorization regression, browser sample reset journey, bounded founder diagnostics view, sanitized workspace provider calls, setup and acceptance runbook. All six commits are candidate implementation; full pinned local execution is blocked in the connector environment. CI and founder acceptance remain required before activation. No real provider requests, deployment, cloud mutation or orders.
