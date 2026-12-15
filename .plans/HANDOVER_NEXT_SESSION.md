# EquitySaar — current handover (15 Dec 2026)
Repository Amonaval/zerodha-algo; active branch ds01-ds06-ui-transformation; main baseline 9f691a04a74be79cff9b3c69cb87132e9f0d1c9e. Last functional fix before QA02 b77e9e3. QA02 candidate 9918030. Resolve HEAD and compare main before edits; this handover is not a fixed branch tip.
## Read order
1. AGENTS.md / CLAUDE.md (rules)
2. .product/03_NEXT_MISSION.md and .plans/MASTER_ROADMAP.md (current plan and gates)
3. .product/01_STATE.md and .plans/DS_IMPLEMENTATION_LOG.md (actual status)
4. .engineering/MODULE_INDEX.md, ARCHITECTURE.md, DECISIONS.md as needed
5. .plans/QA02_BUILD_RECOVERY.md and QA01_RUNTIME_ACCEPTANCE.md now; .plans/MULTI_USER_TRANSFORMATION.md when starting MU00.
## Current evidence and blocker
DS00–DS11A + AX01–05 source/partial fixes committed. User reported local Zerodha connection worked after diagnostics; do not treat it as verified multi-user/production flow. Current architecture file-based profiles and separate encrypted broker sessions, owner opt-in; no Supabase integration yet. User explicitly rejects individual env configuration for 100s of profiles. Target Google/email, PostgreSQL, UI onboarding and admin policies; provider platform approval is external prerequisite.
CI runs 49534318232 and 49545076916 failed during client npm ci: missing yaml@2.9.1. QA02 candidate added; verify current CI before any new dependency/auth work. Container DNS prevented full clone/registry install and browser tests. No deployment/production credentials used. Main untouched. No claims of passing builds, runtime performance or production acceptance.
## Continue
QA02 High: inspect actual CI, repair/fix, run npm ci both, npm run verify:local, strict build. Then MU00 Medium, MU01 High. Follow master order, preserve existing data and capabilities; no new framework. Test read-only paths with mocks, no live order or Telegram sends. Keep secrets private; no per-user env. Use one coherent commit per mission, batch related small changes. Update all affected docs and acceptance evidence, no automatic merge/deploy.
## Local
Existing .env: do not overwrite. npm ci; npm ci --prefix client; npm run dev:all. Web :3000, API :5000/health, production built SPA same origin. npm run broker:check prints no secrets. See DS09_BROKER_SETUP.md. Do not sign out/delete auth record of a valid user merely to troubleshoot; recovery is a migration requirement. No broker required for daily mode. Use existing QA01 checklist for browser/host.
## Short prompt
See .product/HANDOVER.md. Future agent should only need repo, branch and these docs, not a prior chat transcript.

## QA02 evidence update (15 Dec 2026)
CI 49547688101 (9918030): root npm ci PASS, client npm ci PASS, backend syntax PASS, backend node:test 10/10 PASS, frontend Jest 4/4 PASS (2 suites). Strict CRA production build FAIL on ESLint warnings, not dependency resolution. QA02 follow-up 8fc24f9 removes identified unused imports/dead locals, stabilizes hook dependencies and names socket singleton; no lint rule suppression. New CI required; browser/regression acceptance pending.
