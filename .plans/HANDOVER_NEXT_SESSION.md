# EquitySaar — current handover

Repository Amonaval/zerodha-algo, branch ds01-ds06-ui-transformation. Resolve actual remote HEAD and verify CI. Main must remain unchanged until approved merge.

## Resume
- Read [agent rules](../AGENTS.md), [next mission](../.product/03_NEXT_MISSION.md), [roadmap](MASTER_ROADMAP.md), [architecture](../ARCHITECTURE.md), [developer guide](../DEVELOPER_GUIDE.md), [modernization](TECH_MODERNIZATION.md) and [CRA parity](TECH02A_CRA_PARITY.md).
- Use the development branch for integration. The isolated Vite candidate is historical. Merging it separately would add only preparation tools.
- Resume at [the immediate mission](../.product/03_NEXT_MISSION.md). Check [implemented state](../.product/01_STATE.md), [security](../docs/SECURITY_AND_RELIABILITY.md) and [implementation evidence and unresolved gates](DS_IMPLEMENTATION_LOG.md).
- Preserve existing .env/profiles/data; use isolated fixtures, no real orders/sends/provider calls, deployment, main merge or cloud mutation. Follow roadmap for subsequent missions; stop at a genuine architectural/security boundary.
- User documentation hub: [knowledge base](../docs/KNOWLEDGE_BASE.md). Configuration and acceptance have separate canonical guides.
- Local commands and exact toolchain: [developer guide](../DEVELOPER_GUIDE.md). Historical handovers remain in Git.
