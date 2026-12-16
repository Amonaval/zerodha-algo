# Engineering harness — six gates
1. Intent: user outcome, baseline, scope, acceptance and stop condition from MISSIONS.
2. Reuse: inspect real code, compare both old/new capabilities; adopt/compose/extend/build. Preserve baseline.
3. Architecture: applicable boundaries and constraints; no parallel products or calculations for storage differences.
4. Implement: smallest complete slice; regression tests first. Run targeted and npm run verify:local in checkout; actual rendered browser journeys. If checkout unavailable disclose, avoid blind remote-edit loops.
5. Review: whole diff against original founder intent and baseline, not developer plan; fresh-context reviewer for material change where available; classify and fix blockers.
6. Acceptance: exact SHA/evidence, visible outcome, remaining gaps; source ≠ tests ≠ runtime ≠ founder acceptance ≠ release. Stop at failed required gate.

## Enforcement, not bureaucracy
Reuse scripts/verify-local.sh, backend unit, frontend lint/typecheck/test/build, canonical browser and RLS tests. M3R must **implement** missing golden cross-identity capability/analytics, dedup, no-reload and private-isolation checks before closure; these specific new gates are not yet implemented.
- Compare rendered features and same-input results, not branch-specific degraded expectations. Count upstream calls; no personal payload in shared cache. A/B and stale-request/identity tests. Independent expected financial fixtures.
- Before push inspect scope/full diff, secrets, data, locks and results. Batch once, normal fast-forward/lease; one routine Linux job, relevant or milestone extended gates. Docs-only archive may skip build CI after tree/link validation.
- Classify failure; repair coherently and rerun relevant gates; max target three iterations, disclose blockers. No routine per-mission new docs. Update MISSIONS for evidence/next, architecture for boundaries, codebase for map, lessons only for new learning.
