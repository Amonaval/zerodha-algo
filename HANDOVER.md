# EquitySaar F2 · offline milestone

Review branch `temp/f2-review` from `ds01-ds06-ui-transformation`, Amonaval/zerodha-algo. The source branch matched F1 `88f41a7f8e5085aacc957fe84e1f6bc6339d354c`. [Push CI](https://github.com/Amonaval/zerodha-algo/actions/runs/50012783692) passed for that base only. No live provider calls, deployment or founder acceptance.

## Completed
- My Stocks and Today detail use the owned/followed union. Only follows consume capacity or expose Unfollow. Portfolio still uses saved holdings. Why? includes available levels and close history.
- Enforced Yahoo rights and runtime controls for requests, scheduled refresh and background reads. Shared stock reads stay in the fixed universe. Removed direct NSE VIX fallback. Short completed histories retain marks without unsupported technicals or adjusted returns.
- Read-only broker review separates exchanges, flags repeated ISIN and unresolved quantities, and shows eligible line costs and undated broker values independently. Profile reads recheck the encrypted session. No linked ownership, automatic imports, storage changes or broker pricing in portfolio totals.
- After `0904db5`, the founder confirmed all Zerodha holdings were already visible in Settings. The added action **Show in My Stocks** opens the actual My Stocks table with exchange, quantity and T1. It uses a private tab snapshot, rechecks the app connection on entry, focus and every 30s while mounted, and excludes the rows from saved ownership, Today, portfolio totals and backups. Reload requires another explicit read. Broker-side revocation can only be detected on a broker request.

- On `003959f` broker-only CMSINFO had no daily observation. My Stocks now requests exact NSE symbols through the existing authorized personal feed, prioritizing saved stocks within 125. No broker amounts or credentials go to research. BSE stays separate. Raw daily moves are labeled unadjusted. If no close is available, an undated Zerodha last price may be shown independently.

## Verification
- `npm run verify:local` passed with 134 backend and 121 client tests, syntax, lint, types and production build. Three targeted Chromium journeys passed with offline fixtures for named and verified My Stocks plus guest parity. The previous milestone passed 7 parity and 3 targeted browser journeys. Full browser suite and RLS were not rerun. `git diff --check` passed. Node 26.15.0 and npm 11.21.3. Block non-loopback provider access before running fixtures. No new configuration. Restart the backend and rebuild or refresh the client for these changes.

## Next
1. Restart the updated app. Read holdings in Settings, select Show in My Stocks and check CMSINFO for dated evidence and Why? with an authorized personal source or an explicitly labeled broker price without it. Check an overlap and a BSE row. Verify that an unfollow leaves the broker row intact and disconnect clears it. Real provider rights, data, calendar and founder market-day acceptance remain unverified.
2. Before linking holdings, resolve approved retention, broker-account binding and exchange/ISIN provenance across storage, revisions and backups. Keep BSE review-only until supported. Test overlap, refresh, disappearance, expiry and revocation without changing manual records. No cloud schema changes.
3. Isolated read-only orders and positions and full negative execution tests remain pending. Keep execution disabled. No F3–F5 activation.
