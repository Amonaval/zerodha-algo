# Next mission — QA02S (High), then MU01 (High)

QA02 CLOSED: CI [49550301270](https://github.com/Amonaval/zerodha-algo/actions/runs/49550301270) at 575b4729aa8afca4f818ffef94ab464bc294e9f1, Node 20.20.2/npm 10.8.2, both frozen installs passed, fail-closed syntax passed, backend 12/12 (including two harness tests), frontend 4/4, strict optimized CRA build passed. No browser or host acceptance. Root 28/client 100 advisories still require QA02S.

MU00 design checkpoint: .plans/MU00_ARCHITECTURE.md is the implementation contract. No cloud mutation or auth code yet. Source-reviewed high-risk inventory; exhaustive call-site and payload audit remains MU03.

QA02S: collect root/client full and production-only npm audit JSON in registry-enabled CI; classify direct/transitive paths and actual exposure, prioritise high/critical, preserve frozen lockfiles and record evidence. No forced upgrades. If evidence unavailable, record blocker rather than pretend triage is complete. Before MU01 dependency installation, verify SDK version/Node compatibility and Supabase changelog; obtain explicit project/config approval for real integration. Implement local/mock auth first, hosted default deny, legacy unaffected. Read AGENTS.md, master roadmap, handover and MU00 contract. No main merge, deploy, live orders, sends, data transfer, per-user env or cloud mutation.
