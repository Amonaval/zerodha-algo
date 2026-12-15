# EquitySaar — current handover

Repository Amonaval/zerodha-algo, branch ds01-ds06-ui-transformation. Resolve actual remote HEAD and verify CI. Main must remain unchanged until approved merge.

## Resume
- Read [agent rules](../AGENTS.md), [next mission](../.product/03_NEXT_MISSION.md), [roadmap](MASTER_ROADMAP.md), [architecture](../ARCHITECTURE.md), [developer guide](../DEVELOPER_GUIDE.md), [modernization](TECH_MODERNIZATION.md) and [CRA parity](TECH02A_CRA_PARITY.md).
- TECH02B High remains open: registry-generated Vite/Vitest/lint toolchain, source migration and parity verification. Current CRA baseline is green; do not promote unverified locks.
- Current implementation and blockers: [state](../.product/01_STATE.md), [security](../docs/SECURITY_AND_RELIABILITY.md), [implementation and CI evidence](DS_IMPLEMENTATION_LOG.md). Browser/host/app startup/socket/restore remain pending; applicable critical production findings block release.
- Preserve existing .env/profiles/data; use isolated fixtures, no real orders/sends/provider calls, deployment, main merge or cloud mutation. Follow roadmap for subsequent missions; stop at a genuine architectural/security boundary.
- Local commands and exact toolchain: [developer guide](../DEVELOPER_GUIDE.md). Historical handovers remain in Git.
