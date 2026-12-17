# M2 consolidated schema rollout manifest — review only

No database was modified. The five existing versioned source SQL files are the authoritative candidate; each contains its own transaction and is already exercised in sequence by [workspace-rls.sql](../tests/workspace-rls.sql). Keep these files unchanged until the actual project's installed definitions and migration history are known.

| Order | Source | Objects |
|---|---|---|
| 1 | [mu02_workspace.sql](mu02_workspace.sql) | es_holdings, es_watchlist |
| 2 | [m2_personal.sql](m2_personal.sql) | es_profile_preferences, es_paper_trades |
| 3 | [m2_virtual.sql](m2_virtual.sql) | es_virtual_portfolios, es_virtual_valid |
| 4 | [m2_guest_import.sql](m2_guest_import.sql) | es_guest_import_receipts, es_guest_import v3 |
| 5 | [m2_rules.sql](m2_rules.sql) | es_saved_rules, es_saved_rule_valid, es_guest_import v3/v4 replacement |

Seven owner-scoped tables; three functions at the final schema state. All seven tables enable and force RLS; owner policies and narrowly scoped authenticated grants are part of source. RPCs remain security invoker. No broker token, shared market data, or guest identity table is required by this candidate. Browser data remains local; the synthetic broker stores only temporary fixture state.

Run `sh database/tests/transfer-recovery.sh` as a non-root user with PostgreSQL 16+ server and client tools on PATH. This creates a disposable Unix-socket cluster, runs the RLS fixture and transfer prototype, races two owners’ writes, restarts, restores into a fresh database and checks replay. It makes no staging changes.

## Preflight and approval
1. Inspect migration history and actual existing object definitions, constraints, RLS policies, grants, API exposure and function signatures in an authorized staging project. Compare to these exact source files. Never rerun a CREATE against an existing object or drop/recreate user data.
2. Back up and reconcile existing data; test restore independently. Generate a migration delta using the supported Supabase CLI only after review of the actual starting schema. For an empty disposable database use the source sequence above, not a blind re-run in an existing project. Confirm no service-role key is placed in the browser.
3. Review direct RPC payload validation/receipt digest and normal CRUD concurrency with initial import. The existing advisory lock serializes imports, not all CRUD. Do not claim that the initial import excludes simultaneous non-import writes until tested or corrected. Verify ownership, nonanonymous roles, grants and user/session isolation with A/B and anon tests.
4. Verify actual persistence after restart, fresh login, second browser, and backup/transfer round trip. Compare exact cost/quantity, dates and rules. Confirm guest data and any prior legacy files remain unchanged.
5. Release only after explicit approval and final acceptance. Roll back application activation without destroying user data; retain backup and reconciliation evidence.

This manifest is not an executable migration, deployment authorization or production-ready declaration. The [consolidated acceptance checklist](../../docs/VALIDATION.md) owns user validation.
