# EquitySaar FCF integration · session handover

Working branch: `temp/fcf-integration`, based on `temp/f2-review` at `1484ad06ff704c1e2aecb22a08ef1d93b2f0642b`. Historical F1 handover and original branches are preserved. No deployment or cloud mutation.

## This batch
- F2.1 foundation: exchange-specific valuation and research identity in portfolio math; duplicate known ISINs and ambiguous observations fail closed. Private reviewed broker projection retains acquisition cost and instrument identity; manual/CSV records remain separate. Explicit same/separate overlap decisions are bound to quantities, costs, identities and saved revisions. Unrepresentable exact combined averages and ambiguous cross-exchange overlaps remain unresolved.
- F2.2 candidate: Portfolio Intelligence selects Combined, Zerodha or Manual; shows reviewed session rows, asks for explicit overlap decisions, withholds full totals and allocation on unresolved coverage, and keeps editing/CSV/virtual portfolios separate. Existing My Stocks review action remains the entry. No durable broker linking or synthetic broker valuation.

## Evidence
- 16 isolated JavaScript financial assertions and 12 isolated ownership assertions passed against the modified functions. Regression test files added. Full Node/Vitest, lint, build, browser and CI verification not yet performed for this branch; terminal GitHub DNS unavailable, connector used for pinned reads and atomic commits. Existing 134 backend / 121 client and targeted Chromium results apply only to the previous branch.
- Founder previously confirmed broker connectivity, reviewed holdings in My Stocks and broker-only CMSINFO research on the baseline. No new founder acceptance.

## Next
Complete exact separate-lot cost support, complete refresh/expiry/disconnect handling, and align Today and My Stocks with the same effective ownership model. Verify portfolio rendering and source filtering, incomplete coverage, synthetic exclusion, revision changes and session isolation before freeze. Read-only orders/positions, F3 cleanup, F4 verification and F5 founder review remain open. Do not enable new provider entitlements or real trading. No schema/config changes.
