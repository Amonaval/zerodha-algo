# Next mission — TECH02B (High)

Prerequisites TECH01 and TECH02A closed; TECH02B security and static-routing checkpoint verified. Proceed with registry-generated Vite toolchain and source migration; [parity inventory](../.plans/TECH02A_CRA_PARITY.md) and [CI evidence](../.plans/DS_IMPLEMENTATION_LOG.md).

Read the linked handover, architecture, developer guide, modernization and CRA parity inventory. Resolve actual remote HEAD and CI; [current verification and blockers](../.plans/DS_IMPLEMENTATION_LOG.md). No public release.

## Resume the existing candidate

- Candidate branch: `tech02b-vite-candidate`, checkpoint `508bc695400d9f8a687f8e509ace2e9fe2c1a281`, [CI 49565176022](https://github.com/Amonaval/zerodha-algo/actions/runs/49565176022). Inspect generation and both matrix/container jobs; do not start a redundant new candidate. Review any missing lint rules or source errors rather than bypassing checks.
- Candidate workflow generates the real npm lock and a staged patch. The generate job emits `MIGRATION_FILE`, `MIGRATION_COPY`, `MIGRATION_DELETE` and `MIGRATION_COUNT` records in job logs; reconstruct only complete files, verify exact Git blob hashes, review the delta and file modes, and promote atomically against the current development HEAD only after acceptance. Do not promote the candidate-only preparation scripts or workflow. If extraction cannot be verified, use a registry-enabled Codex checkout instead.
- Reconcile the standalone ESLint 10 + Oxlint split with the captured CRA lint rule inventory (see implementation log); no deprecated ESLint 9 or forced peers. Browser and actual host acceptance remain distinct gates. TECH03 starts only after TECH02B passes.

## TECH02B acceptance
- Generate candidate Vite/plugin-react/Vitest and standalone ESLint toolchain from actual registry in CI or Codex. Pin supported versions and verify engines/peers; regenerate real client lock, never fabricate. Preserve React18/MUI5/Router6 and backend dependencies. Keep baseline usable until candidate verifies.
- Migrate root HTML/JSX and lazy imports, public env exact allowlist and legacy build variables, same-origin API/health/socket proxy with port 3000 strict, production client/build and retired public/auth.html notice, 16 routes/dev-only playground, all profile and mode semantics. Fix token attachment to trusted API path and explicit JSON /api 404 (test both); no foreign-origin credentials. Preserve existing data and routes, do not touch .env/profiles/data.
- Preserve 21 backend/4 frontend baseline test intent and add regressions for URL/auth boundaries, env exposure, route/static/deep-link/API JSON and socket, standalone zero-warning lint, strict builds and frozen npm ci on Node26/24; Docker artifact and safe fixture browser/host checks as available. Capture audit before/after and exact CI evidence; no real provider calls, orders, messages or cloud mutation. Document unresolved browser/host checks honestly.
- Record CI evidence once in the implementation log; update only documents whose owned content changes, per AGENTS.md. Coherent commit after candidate acceptance. TECH03 Express5 follows, then TECH04/05 and MU01B–07. No main merge or deployment.
