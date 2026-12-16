# Validation and acceptance guide

Current exact CI evidence belongs to [implementation log](../.plans/DS_IMPLEMENTATION_LOG.md). A green mock test is not evidence of a real provider or public deployment.

## Manual checks (disposable sample data)
| Workflow | Action | Expected |
|---|---|---|
| Startup | Start legacy mode, inspect /health, open UI | Health OK, correct mode, no unexpected real broker/notification |
| Navigation | Today, My Stocks, Portfolio, Discover, Settings and advanced routes; direct refresh | Pages render, clear unavailable states |
| Watchlist | Add WIPRO to sample list; reload; remove; reload | Authoritative list persists; another guest does not inherit it |
| Holdings | Add INFY 7 @ 1234.50; update quantity to 8; reload | Quantity and average price preserved; same symbol replaced |
| Paper ledger | Create/edit/close/delete virtual trade in fixture | Exact realized P&L, no live order; automated fixture expects ₹14 |
| Daily data | Inspect source/close date, Why?, incomplete coverage | No false quiet when evidence unavailable |
| Layout | 390, 768, 1440 widths; light/dark legacy theme; keyboard | Core screens fit, focus and labels usable |
| Account disabled | Start separate preview without provider vars | Explicit not configured; no portfolio route |
| Account password | Correct and incorrect password, refresh, sign-out, login again | Only confirmed account accepted; refresh retains session, sign-out removes it |
| Account isolation boundary | /api/portfolio in account preview; incognito; restart | 404, no inherited session, reauthentication after restart |
| Existing workspace | Stop preview and restart legacy with original configuration | Existing files unchanged; no account auto-link |

Do not test writes on valuable data, trigger orders, send notifications or connect real broker accounts without approval. Optional real Supabase acceptance: manually confirmed test accounts only, no email delivery required. Record date, commit, actual result, expected result and reproducible error without PII/secrets.

## Automated checks

```sh
npm run test:backend
npm run lint --prefix client
npm run typecheck --prefix client
npm test --prefix client
npm run test:proxy --prefix client
npm run verify:local
npm run build --prefix client
npm run test:e2e:install --prefix client
npm run test:e2e --prefix client
```

Playwright fixtures use separate loopback ports 5189 (legacy demo) and 5190 (account mock). Do not point them at a live application. No real provider calls. CI also tests both supported Node versions, frozen locks and offline container.

## Risk-based verification policy
- Pure documentation: verify relative links, examples and consistency; no manual security rescan.
- UI change: targeted component/browser checks and relevant regression.
- Auth/storage/financial change: targeted negative and positive tests, full application/browser verification at integration boundary; security checks when trust boundaries change.
- Dependency, Docker, workflow or runtime change: frozen installs and affected audit/SBOM/image gates.
- Before integration/release: required branch checks and unresolved applicable security findings; no skip or suppression solely for speed. Existing push-triggered workflows remain configured; changing their triggers is a separate reviewed decision.

## Release gates (not yet met)
Independent production authentication/session acceptance; MU02 migrations/restore and count/hash/financial reconciliation; MU03 two-user API/RLS and socket/default-deny isolation; supported onboarding; provider terms/approved connection; production TLS/session recovery, data export/deletion; actual backup and restore across stores; browser and load acceptance; explicit release approval. Source merge does not equal deployment.

## MU02A offline inventory (source)
Run only against a disposable offline copy of the profiles directory, outside the repository and live persistent roots:

```sh
node scripts/mu02-inventory.cjs --offline-copy /absolute/path/to/copied-profiles
```

No database writes, profile mutations or provider calls. Report includes opaque ordinal source IDs, categories, mode, counts, exact-byte hashes and review flags. Absent files are not assumed empty. Restricted config/auth/usage files are counted but never read. Unknown/unsafe entries, malformed JSON, invalid rows and duplicates require review. A zero exit code does NOT establish import readiness; source ownership proof, precise financial reconciliation, complete inventory, migration schema/RLS and restore remain open. Keep reports private (hashes are sensitive reconciliation evidence); do not commit them. Never run against live data. Targeted tests: node --test backend/tests/mu02-inventory.test.js.

### MU02B storage candidate
Run node --test backend/tests/workspace-repository.test.js. The application CI has a disposable PostgreSQL service running database/tests/workspace-rls.sql with simulated Supabase auth roles; never run this fixture against a real database. Candidate database/schema/mu02_workspace.sql is not a generated Supabase migration or applied schema. Review the exact CI evidence before generating a versioned migration locally. Real adapter source wiring is explicitly disabled by default; see setup. Slots bounded by database check/unique constraints enforce hard row caps even for concurrent direct Data API inserts; contention yields conflict, not overwrite.

### MU03 API isolation candidate
Run node --test backend/tests/workspace-boundary.test.js. Two synthetic accounts prove the new injected workspace boundary rejects cross-account reads/writes, stale revisions, stale login binding, supplied owner fields, external origins and legacy/bearer credentials. This is not an actual Supabase end-to-end acceptance. Real startup defaults to no workspace repository; explicit opt-in requires reviewed schema/isolation acknowledgement.

### MU04 workspace candidate
Use the synthetic fixture in setup. Test manual add/edit/remove, watchlist tracking, correct quantity/average cost after reload, CSV preview no writes, confirmation, duplicate/invalid/conflicting rows, replay no overwrite, sign-out and Alice/Bob separation. Run node --test backend/tests/workspace-csv.test.js backend/tests/workspace-boundary.test.js and built Chromium workspace.spec.js via existing Playwright config (ports 5189–5191). Data resets on fixture restart. Initial real development persistence and file picker acceptance were subsequently user-reported PASS; see canonical implementation evidence.

## Real development provider acceptance
See [persistent development setup](SETUP_AND_CONFIGURATION.md#persistent-development-workspace). Automated acceptance exercises actual Supabase password sessions and user-token Data API calls; requires explicit dev project ref and two empty disposable accounts. A/B must not see, update, delete or insert the other's fixture, or reassign ownership. Checks owner decimal roundtrip, revision conflict, new password session, fixture delete/restore and exact cleanup. Mock regression: node --test backend/tests/workspace-acceptance.test.js. The real run is operator-only, never CI. Record only PASS/FAIL stage and commit; no credentials, tokens, user IDs or raw financial rows. Browser follow-up: restart the backend, reauthenticate, check persistent holdings and watchlist; sign out and check B stays separate. This is not disaster recovery, migration parity, hosted TLS/session or full production acceptance.

Native file-picker regression: choose an actual UTF-8 CSV with BOM/CRLF, return focus before selection, verify filename and enabled Preview import, then confirm and read back. Empty files must show inline errors. Sample-only tests do not cover the native picker.

MU05A: run node --test backend/tests/broker-preview.test.js and the built workspace browser tests. Verify approval-required card on real preview (no provider request); synthetic connect/callback/read/disconnect, signout isolation, callback replay and expiry. No production broker acceptance implied. See [broker guide](BROKER_MULTI_USER.md).
