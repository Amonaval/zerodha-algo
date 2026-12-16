# Daily briefing — pilot source and usage

The account Today page has a market pulse from a **separately approved, operator-supplied end-of-day JSON file**, not a live feed. The default is unavailable, and the isolated synthetic runner shows clearly labelled sample data. Do not supply personal account data, broker tokens or raw private portfolio records in this shared file.

For local development only, if you have permission to use the source for this purpose, set app-wide environment variables (not client or per-user):
- HOSTED_EOD_FILE: absolute path to the approved JSON file outside the repository; replace atomically when updating.
- HOSTED_EOD_APPROVED_ACK=true: operator confirms data rights and verified source/identity/session semantics.

Example shape (illustrative numbers; do not copy as real market data):
```json
{"synthetic":false,"source":"Approved EOD source","session":"2026-12-15","previousSession":"2026-12-14","expectedSession":"2026-12-15","indices":[{"symbol":"NIFTY50","close":"26000","previousClose":"25900","comparable":true}],"stocks":[{"symbol":"INFY","close":"1200","previousClose":"1250","comparable":true}]}
```
The operator must validate NSE instrument mapping, completed sessions, previous trading close and corporate-action-adjusted comparability; use comparable=false and previousClose=null if uncertain. expectedSession is the operator's expected completed session, not an exchange-calendar calculation. Update it when a newer completed session is due; aged bundles (>3 calendar days) or mismatched expected session show historical/unavailable. Same-day close before 16:00 IST rejected. Maximum 2 MiB, 5000 stocks; decimals are positive strings with up to four places. No automatic fetch, redistribution approval or production activation implied. Synthetic input is rejected by the real reader.

Today shows comparable close pairs, source, missing coverage, index moves, largest stock moves and a constant-saved-quantity portfolio comparison only if every holding is comparable. Not account return, tax lots or actual P&L.

VALUE02: stock rows may include nonnegative integer `volume` and positive integer `averageVolume20` (average of 20 prior comparable completed sessions, rounded to nearest whole share by the source). Missing/invalid values remain unavailable. Thresholds: absolute close-to-close move >=3% or volume >=2x baseline. No inference of why a move occurred, no predictive signal.

VALUE03: optionally include `events: {reviewedThrough,coveredSymbols,items}` in the approved EOD bundle. Each item: `{symbol,type,title,publishedDate,eventDate,url}`; types filing/results/board_meeting/corporate_action. Use original HTTPS NSE/BSE disclosure links only; no invented titles or links. Covered symbols are an explicit supplied review set, not proof of exhaustive exchange coverage. Recent seven-day and upcoming fourteen-day items only; historical review and missing coverage labelled. Malformed event block becomes unavailable without discarding valid prices. Sample events never link to real announcements.

VALUE04: Today is the default briefing. Read pulse, material observations and company developments; mark the briefing reviewed explicitly, choose useful/not useful if desired, and expand the stock review list only when needed. Completion and feedback are component-local and reset when the briefing changes or the page unmounts. They are not collected or persisted; pilot retention measurement remains outstanding. New accounts can add a first NSE symbol directly. The 90–300 second target is a hypothesis, not a measured result.

Portfolio pulse also identifies the largest positive and negative rupee contribution among comparable saved holdings (quantity held constant × close difference). Partial coverage never represents a whole-portfolio total. If no source is configured, the briefing points the operator to the approved local EOD file setup above.
