# EquitySaar F2 · offline milestone

Review branch `temp/f2-review` from `ds01-ds06-ui-transformation`, Amonaval/zerodha-algo. Remote and checkout matched F1 `88f41a7f8e5085aacc957fe84e1f6bc6339d354c`. [Push CI](https://github.com/Amonaval/zerodha-algo/actions/runs/50012783692) passed for that base only. No live provider calls, deployment or founder acceptance.

## Completed
- My Stocks and Today detail use the owned/followed union. Only follows consume capacity or expose Unfollow. Portfolio still uses saved holdings. Why? includes available levels and close history.
- Enforced Yahoo rights and runtime controls for requests, scheduled refresh and background reads. Shared stock reads stay in the fixed universe. Removed direct NSE VIX fallback. Short completed histories retain marks without unsupported technicals or adjusted returns.
- Read-only broker review separates exchanges, flags repeated ISIN and unresolved quantities, and shows eligible line costs and undated broker values independently. Profile reads recheck the encrypted session. No linked ownership, automatic imports, storage changes or broker pricing in portfolio totals.

## Verification
- `npm run verify:local` passed with 133 backend and 115 client tests, syntax, lint, types and production build. System Chromium passed 7 parity journeys and 3 targeted account, browser and broker journeys across two runs. Full browser suite and RLS were not rerun. `git diff --check` passed. Node 26.15.0 and npm 11.21.3. Block non-loopback provider access before running fixtures. No new configuration. Restart the backend and rebuild or refresh the client for these changes.

## Next
1. Review the working diff. In fixtures own 3 INFY at ₹100.25 and unfollow it. Check Why?, Today and Portfolio for ₹300.75 cost and ₹3,600 at ₹1,200. Confirm missing marks suppress totals. Real provider rights, data, calendar and founder market-day acceptance remain unverified.
2. Before linking holdings, resolve approved retention, broker-account binding and exchange/ISIN provenance across storage, revisions and backups. Keep BSE review-only until supported. Test overlap, refresh, disappearance, expiry and revocation without changing manual records. No cloud schema changes.
3. Isolated read-only orders and positions and full negative execution tests remain pending. Keep execution disabled. No F3–F5 activation.
