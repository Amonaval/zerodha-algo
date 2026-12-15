# MU06 — administration boundary and pilot runbook

## Implemented source
The loopback synthetic workspace fixture injects a server-owned membership roster: Alice is an administrator, Bob is an ordinary member. The real account startup does not inject this service. Every admin request independently verifies the session, binds the per-login workspace view, rejects identity/role spoofing, and checks the server-owned subject membership. The workspace exposes only an optional capability flag for eligible subjects. The separate read-only admin endpoint has no holdings or broker repository dependency. No email, token, UUID or financial record is returned in the demo roster.

Build the client and run `node scripts/workspace-browser-fixture.cjs`. Open http://127.0.0.1:5191/account, sign in with alice@example.invalid / fixture-password and select Open administration. View fixture account counts, roster, registration closed and provider approval required. Sign out and sign in with bob@example.invalid; administration is absent and direct requests denied. Never enter real data into this fixture. Counts are fixture roster counts, not production users or usage.

## Real administration remains disabled
No live roster, registration mutation, invite issuance, provider activation, telemetry or admin user bootstrap has been configured. Registration remains closed. The read-only view is not a live admin dashboard.

## Protected persistence contract for MU06B
- Use private server-owned membership and policy records, with unique verified UUIDs, least privilege, revocable roles and explicit audit. Do not accept self-asserted JWT user metadata, browser role headers, or a per-user environment list.
- A narrowly scoped server adapter must independently check current membership on each privileged operation; deny on missing or unavailable membership. Roster access and policy changes are separately permissioned. Bootstrap an initial admin only with explicit operator approval, audited out of band; do not use the first signup as admin.
- No browser service-role key. Do not expose privileged tables or functions to the Data API; test grants and RLS in an isolated database before creating an approved migration. No private portfolio or broker fields in the admin projection.
- Registration policy must gate every actual signup channel, including OAuth and email; disabling an app form is not enforcement. Preserve existing-user sign-in and recovery; a policy edit must not automatically change Supabase settings. No provider approval can be granted by an app toggle. Record before/after policy, actor and timestamp in a protected append-only audit; revision-checked writes, bounded lists, no credentials in logs.
- Usage/error metrics require measured, bounded aggregate events and a retention policy; do not fabricate data or infer financial values. Invite flow optional: hashed expiring single-use secrets, atomic consumption, no raw invite logging. Role mutation, destructive admin actions and release remain gated until independent negative tests and recovery review.

See [roadmap](MASTER_ROADMAP.md), [security policy](../docs/SECURITY_AND_RELIABILITY.md) and [implementation evidence](DS_IMPLEMENTATION_LOG.md). No schema or cloud settings applied.
