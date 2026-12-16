# EquitySaar knowledge base — navigation and operational reference

This is the entry point to the living project knowledge base. It links to the canonical owner of each subject rather than copying mission reports.

## Product model
EquitySaar is India-first direct-equity research, not an execution platform. Target: one original application for guests and verified accounts, optional Zerodha, meaningful daily review. See [vision](../.product/00_VISION.md) and [roadmap](../.plans/MASTER_ROADMAP.md). Current /account section is transitional, not final UX.

## Where to find everything
| Question | Canonical document |
|---|---|
| How do I start/use it? | [README](../README.md), [User guide](USER_GUIDE.md) |
| What are all configuration options? | [Setup and configuration](SETUP_AND_CONFIGURATION.md), [.env.example](../.env.example) |
| How do I verify it? | [Validation](VALIDATION_GUIDE.md), [Developer guide](../DEVELOPER_GUIDE.md) |
| How is it designed? | [Architecture](../ARCHITECTURE.md), [MU00 migration architecture](../.plans/MU00_ARCHITECTURE.md) |
| What source module owns a feature? | [Module index](../.engineering/MODULE_INDEX.md), [Indicators](../.engineering/INDICATORS_REFERENCE.md) |
| What is actually implemented? | [Product state](../.product/01_STATE.md) |
| What comes next? | [Roadmap](../.plans/MASTER_ROADMAP.md), [Next mission](../.product/03_NEXT_MISSION.md) |
| What decisions were made? | [Engineering decisions](../.engineering/DECISIONS.md), [Multi-user plan](../.plans/MULTI_USER_TRANSFORMATION.md) |
| What passed/failed, exact commits and CI? | [Implementation log](../.plans/DS_IMPLEMENTATION_LOG.md) |
| Multi-user broker setup and approval? | [Broker guide](BROKER_MULTI_USER.md) |
| Security, recovery, release policy? | [Security and reliability](SECURITY_AND_RELIABILITY.md) |
| How to resume development? | [Agent rules](../AGENTS.md), [Handover](../.plans/HANDOVER_NEXT_SESSION.md) |

## Mental model
Legacy client: React/MUI/Vite → Express REST and Socket.IO → profile JSON/snapshots, optional Mongo and providers. Transitional account fixture: separate React entry → loopback Express account endpoints → trusted Supabase Auth project; opaque HttpOnly session in memory, verified UUID; no legacy file/API/socket access. Target: request-scoped authenticated PostgreSQL operations with RLS; shared licensed market observations separated from private data; server-only broker vault. Never trust a display name, supplied owner ID or editable user metadata as authorization.

## Troubleshooting
| Symptom | What to inspect |
|---|---|
| Blank page or build failure | Correct Node/npm, frozen installs, build logs, browser console (redact secrets) |
| Backend not reachable | Port 5000, /health, correct origin, process startup |
| Supabase unconfigured | Process environment, exact project URL/publishable key, explicit registration-closed acknowledgement |
| Password rejected | Correct test project/user, confirmed email, password enabled; no SMTP needed |
| OTP missing | Deferred delivery configuration; use Phase 1 password |
| Session lost | Expired/restarted in-memory preview; login again |
| No dashboard after account login | Check workspace flags and approved database acceptance in setup; current account section is transitional; see next mission |
| CSV selection or preview disabled | Confirm latest build, UTF-8 .csv, filename status, row validation; see setup troubleshooting |
| Real acceptance refused or empty-account stage fails | Check private env file, project reference, Data API and empty test accounts in setup |
| Broker unavailable | broker:check, owner profile, profile token, connector flag, callback; no auth.html |
| Missing quotes | Mode, source, date, coverage, provider availability; do not invent values |
| Missing/incorrect holdings | Stop writes, preserve files, inspect mode and source, reconcile offline; never reset data |
| Test failure | First failing CI step, exact commit, reproduce isolated; do not weaken assertions |

## Documentation ownership and development discipline
README is short entry; user guide explains workflows; setup owns environment reference; validation owns reproducible checks; architecture owns boundaries; roadmap owns order and status; product state owns implemented features; implementation log owns evidence. Historical documents may describe retired behavior; current documents and source win. Update only affected owners after each mission. Batch small related changes; no history rewrite, deployment, live data mutation or provider sends without approval.

## Integration and release
Work on the current approved branch until merge explicitly approved. Source integration and deployment are separate. Product-first milestones: simple auth → storage → isolation → onboarding → approved broker → admin → intelligence → measured performance → UI polish → final security/recovery → approved pilot. See roadmap for acceptance and blockers.
