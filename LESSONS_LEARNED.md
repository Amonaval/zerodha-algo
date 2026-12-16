# Lessons learned — portable AI development reference
Read on relevant decisions/retrospectives, not every session. Record failure → control → evidence; no daily diary.

## EquitySaar (16 Dec 2026)
[60-commit comparison](https://github.com/Amonaval/zerodha-algo/compare/a76b663a40487a39143244831aa72e0332a04a49...8f0fddd27ca9f9136393a2b4756f820926ed8710): 177 files changed, 106 added. 175 push-triggered workflows in audited window: 152 success, 23 failure. Runner minutes/cost unmeasured. Green M3 CI but founder acceptance failed.
| Failure | Transferable control |
|---|---|
| Separate account app, then scoped feature forks in same shell | Shared business behavior, not merely same URL; separate data access, test feature parity |
| Parallel EOD feed despite existing backend | Inventory source of truth; reuse acquisition and deterministic derivation |
| Green tests for reduced features | Golden baseline/user-job tests, actual runtime and acceptance, not code existence |
| Excessive CI and micro-commits | Checkout/local verification, one batch, path-based risk gates |
| JSX/import failures discovered remotely | Syntax/lint/import tests before push |
| SPA full-page reloads | Browser tests measure document navigation and secure teardown |
| Stale duplicated docs/tunnel vision | Short entry, conditional reading, source over status, archive old authority |

## Cross-project evidence
- **TrustWeave:** shared semantics, server/RLS authority, no silent feature regression, behavior QA, highest-value bounded mission. 30/70 lean delivery and 20/80 reuse are heuristics, not KPIs. Bounded diff → deterministic gates → classified repair → independent review → evidence → release without another agent framework. [Constitution](https://github.com/Amonaval/trustweave/blob/a194d05899217c6882510e8fff17971659daacc0/generic-family-hierarchy-4/ARCHITECTURE-CONSTITUTION.md) · [ROI](https://github.com/Amonaval/trustweave/blob/a194d05899217c6882510e8fff17971659daacc0/generic-family-hierarchy-4/docs/product/01-DECISION-ROI-AND-EXECUTION-RULES.md) · [Lessons](https://github.com/Amonaval/trustweave/blob/a194d05899217c6882510e8fff17971659daacc0/generic-family-hierarchy-4/docs/product/03-LESSONS-AND-KILL-LIST.md) · [Harness](https://github.com/Amonaval/trustweave/blob/a194d05899217c6882510e8fff17971659daacc0/generic-family-hierarchy-4/missions/mission-003/EXECUTION-HARNESS.md).
- **Runtime Intelligence / performance:** one reusable core and thin framework adapters, bounded scans/overhead, one primary commit, evidence honesty (correlation ≠ causality), no cloud by default. Recover/classify/test/consolidate/simplify before productizing. [Engineering rules](https://github.com/Amonaval/runtime-intelligence/blob/a9cd2d5454331d16cf3686756734440b3cf07844/docs/ENGINEERING-RULES.md) · [Mission rules](https://github.com/Amonaval/runtime-intelligence/blob/a9cd2d5454331d16cf3686756734440b3cf07844/docs/MISSION-EXECUTION-RULES.md).
- **DevAI performance:** compare tracks against code; keep/adopt/wrap/replace/separate/kill; model-neutral evidence, no duplicate resolvers/reports, before/after verification. [Decision protocol](https://github.com/Amonaval/devaiwebtool/blob/47143fe6f80fad46ba6bc7c19f87a14f6e2f0c4b/docs/CLAUDE-HANDOFF-03-EVALUATE-ADOPT-MERGE.md).
- **Jaanch:** golden scenarios, shared presentation semantics, deterministic evidence/safety, no infrastructure more than one mission ahead. [Mission system](https://github.com/Amonaval/jaanch/blob/3807c6acc6e7448e159af355395b85e35600e9f9/docs/missions/MISSION_SYSTEM.md).
- **Swadhan:** immediate consumer value, financial safeguards, lean conditional documentation, preserve history, verify actual journeys. [AGENTS](https://github.com/Amonaval/peersonal-wealth-managment/blob/f005fee776d9a43e6be6385aa7ca207ea5ec35dd/AGENTS.md).
- **Universal Dependency Engine:** prior conversation evidence, not repository-verified (not found in current GitHub installation). Shared deterministic remediation kernel for CLI/web/extension, provider adapters, immutable SHA evidence, bounded parent upgrades, simulate/install/build/test/rescan; distinguish verified build/security/publication. Prior review found three disconnected products despite shared renderer: same error as EquitySaar.

## Portable recipe and kill list
One outcome, accepted baseline, conditional reading, code-first reuse, bounded scope, local deterministic gates, independent requirement-vs-diff review, actual user acceptance, exact evidence and one batch. Preserve proven core; extract generic seam only when real use proves it. Never build second product for adapter, hide regression behind safety, confuse verification and release, overbuild governance or make founder repeat routine QA. Stop if value/evidence insufficient. Update only for reusable learning that changes a control. [Historical EquitySaar evidence](archive/2026-12-16/INDEX.md).
