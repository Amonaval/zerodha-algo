# Next mission — TECH04C — scoped server state (High)

Introduce a single session-scoped TanStack Query client for Today, My Stocks and portfolio. Key private data by subject, mode, feature and parameters. Preserve missing values, freshness metadata, retries and legacy modes. Test deduplication, cancellation on logout and mode switches, late responses, no retries after authentication failure, and confirmed write invalidation. Never persist private caches. Keep hosted identity disabled.

Follow [acceptance criteria](../.plans/TECH_MODERNIZATION.md) and [repository instructions](../AGENTS.md). Check the live development HEAD and [verification evidence](../.plans/DS_IMPLEMENTATION_LOG.md). Use isolated fixtures only. Preserve data, modes, routes and financial semantics.
