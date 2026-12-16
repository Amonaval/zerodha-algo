# Acceptance and release — conditional
[M3R acceptance](../MISSIONS.md) overrides old passing CI. Use fixtures or approved disposable accounts.

| Risk | Required evidence |
|---|---|
| Parity | Four modes + A/B: actual rendered same observation, Why?, Today/Portfolio/scanner/filter/heatmap/supported radar; virtual/paper/rules/CSV, baseline routes |
| SPA | Internal clicks no document reload; signout/cross-tab/identity, private request/cache/socket cleanup |
| Data economy | Overlapping requests one refresh/key, fresh hit zero; budget, backoff, stale/date/source/coverage; no UI provider or personal payload in shared cache |
| Storage | A/B/anon server ownership, revision conflicts, portable preview/confirm, no source overwrite, dedicated guest-transfer browser test |
| Finance | Exact quantities/cost/date, partial marks, adjusted history/corporate actions, benchmark/cashflow, unknown sector, no double count |
| Schema | Approved delta against actual definitions, direct RPC receipt digest/concurrent normal CRUD vs import, restart/fresh login/second browser, backup/restore; [manifest](../database/schema/M2_ROLLOUT.md) |
| Broker | Approved official consent, durable binding, expiry/replay/revoke; ISIN/exchange/T1/pledge reconciliation; no token in export/logs |
| Release | TLS, role/socket/job isolation, dependency/container/security, provider rights, regulatory/privacy review, measured latency/cost, founder-approved pilot/deploy |

Run existing targeted tests, npm run verify:local, relevant Playwright/RLS locally; milestone CI as applicable. [Historical M2 details](../archive/2026-12-16/docs/M2_ACCEPTANCE.md), [security reference](../archive/2026-12-16/docs/SECURITY_AND_RELIABILITY.md). Open gates above authoritative. No live provider/schema test without approval.
