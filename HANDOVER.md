# EquitySaar FCF integration — freeze candidate, verification pending

Authorized review branch: `temp/fcf-integration`, forked from `temp/f2-review` at `1484ad06ff704c1e2aecb22a08ef1d93b2f0642b`. F1 remains complete. Main and both previous development/review branches remain untouched. No deployment, cloud/schema changes, provider calls or new entitlement acknowledgements.

## Implemented on integration branch

- F2.1–F2.4: session-scoped reviewed ownership projection shared by Today, My Stocks and Portfolio Intelligence. Combined/Zerodha/Manual portfolio selector; stock source filters; explicit same/separate ownership review bound to saved revision, broker identity, quantity and cost. Separate lots retain exact acquisition costs. Watchlist and virtual holdings are independent. Missing/duplicate instruments, unresolved overlap, incomplete valuation and unsupported adjusted returns do not produce complete totals. BSE never borrows NSE marks; available broker last price is separately labeled undated. Preserve saved records, research permission gates and existing Why?/charts.
- F2.5/F2.8: initial report review, existing connection detection and refresh from investor screens. Reject empty, disappearing or changed-connection reports without review; expired/revoked sessions and late responses are rejected. No durable broker linking or raw report/credential persistence in workspace, backups or exports. Read-only order/net-position report on Trading dashboard for authorized named/verified sessions, separate from ownership/paper.
- F3: shared research hook, clearer review and preferences; legacy real place/modify/cancel/exit/bracket execution denied even with legacy and auto flags enabled. Strategy placement can only use the existing simulated paths; mock and explicitly configured paper placement retained. No speculative dependency, scheduled job or reachable legacy tool removal. Broader settings cleanup and unused-wrapper reachability review remain optional/pending, not certified.
- F4/F5: integrated golden fixtures and freeze review below; no release or founder acceptance claimed.

## Verification evidence

- Previous branch only: 134 backend tests, 121 client tests, lint, types, build, three targeted Chromium journeys passed as reported in the prior handover. Founder confirmed Zerodha connection, holdings and CMSINFO research on that baseline.
- Integration branch: isolated JavaScript assertions passed across exchange-safe valuation (16), ownership projection (12), exact lots (8), Today movement (13), research rows (11), lifecycle (11), read-only adapter/session (15), legacy execution denial and simulation (13), reviewed refresh (8), and four integrated golden fixture cases (29 assertions). Several harnesses used explicit fake/stubbed dependencies; these are assertion counts, not full test-suite results. No real provider traffic.
- Golden broker INFY: 3 shares at ₹100.25, close ₹1,200, prior close ₹1,250: cost ₹300.75, value ₹3,600, gain ₹3,299.25, comparable daily move −₹150 (−4%). Mixed ownership, same-share dedup, separate exact cost, BSE/duplicate identity, incomplete prices and 155-stock research universe covered by fixtures.
- Full checkout unavailable in connector environment; local Node 22.16/npm 10.9 not project pins. No full Node/Vitest, lint, types, build, browser, RLS, performance, backup/restore, HTTP denial or two-account runtime acceptance claimed for this branch. Existing CI workflow previously ignored the temp branch. The gated `[fcf-ci]` push now requests the primary pinned verify job and browser job, with provider egress blocked during tests. Actual run status must be checked against latest SHA. No dependency or schema changes; extended jobs not requested for this bounded run.

## Founder review (after CI and corrective verification)

1. Update checkout: `git fetch origin`, `git switch --track origin/temp/fcf-integration` (first time), or `git switch temp/fcf-integration` and `git pull --ff-only origin temp/fcf-integration`.
2. Existing Node 26.15.0/npm 11.21.3 and existing configuration; restart via existing `npm run dev:all`. No new environment variable. If testing locally, use disposable fixtures and block non-loopback provider access for automated tests.
3. Use the already authorized personal Zerodha connection. In Settings read and review holdings, then Show in My Stocks. Check Today and Portfolio Intelligence; switch Combined/Zerodha/Manual. Confirm same-share overlaps or explicitly separate holdings; no manual record mutation.
4. Check BSE (e.g. any actual BSE holding), unresolved rows, broker last price label, CMSINFO or another actual NSE holding with dated Why? evidence. Follow/unfollow owned stock without affecting quantity. Check manual/CSV and virtual holdings separately.
5. Refresh holdings from Today/Portfolio/My Stocks, check failed/missing reports do not silently liquidate, and confirm disconnect/logout/expiry hides private broker data. After reload/restart review again (session-only; no durable ownership linking).
6. Trading dashboard > Zerodha activity > Read orders and net positions. No actual order execution. Check paper, backup/restore and private account separation independently.

## Freeze gate / remaining external dependencies

Full CI and browser acceptance, missing-data/large portfolio and two-account runtime verification, actual performance measurements and founder acceptance are open. Provider retention/distribution rights and any future durable cross-exchange ownership binding are external dependencies; no new entitlement implied. Do not merge, deploy or start new feature missions. Correct verified defects, financial/security issues and provider compatibility only; obtain explicit founder release approval.
