# EquitySaar — start here
Work only Amonaval/zerodha-algo / temp/fcf-integration. Resolve HEAD and exact CI; read [MISSIONS](MISSIONS.md) and [HANDOVER](HANDOVER.md) for the current acceptance boundary. Inspect actual source. Use the conditional references below.

| Conditional task | Read |
|---|---|
| Prioritization/new capability | [INVESTOR](INVESTOR.md), [EXECUTIVE_COUNCIL](EXECUTIVE_COUNCIL.md) |
| Architecture/identity/data/UI boundaries | [ARCHITECTURE](ARCHITECTURE.md), relevant [codebase](codebase.md) rows |
| Finance/security/provider/cloud | [CONSTRAINTS](CONSTRAINTS.md), relevant [validation](docs/VALIDATION.md) |
| Implementation/review/push | [RULES](RULES.md), relevant existing tests |
| Setup/broker | [setup](docs/SETUP_AND_CONFIGURATION.md), [broker](docs/BROKER_MULTI_USER.md) |
| Retrospective/decision recovery | [LESSONS_LEARNED](LESSONS_LEARNED.md); archive only for specific evidence |

**Binding:** one product, common business screens/calculations, shared backend market intelligence; identity changes private storage, not features. Reuse before creating; no direct UI market-provider calls. Preserve baseline functionality, SPA, financial correctness, isolation and data. Source/runtime outrank status docs.
Freeze scope; verify locally, batch related work, use Amonaval identity and normal fast-forward/lease. One routine Linux job; extended gates only for relevant risks/milestone. No main merge, deploy, real provider calls or cloud/destructive mutation without approval. Stop on failed acceptance; never equate CI with user acceptance. No speculative infrastructure or duplicate docs. Archive is not active guidance.
