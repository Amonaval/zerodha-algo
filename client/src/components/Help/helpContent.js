// Help describes the shared investor screens. Operator tools have separate access.
export const HELP = {
  '/': ['Today', 'Check the close date and price coverage before comparing values. Movers show the rupee impact on current quantities. Open Portfolio to resolve overlapping records or review missing prices.'],
  '/my-stocks': ['My Stocks', 'Owned shows manual and CSV holdings. Broker shows the Zerodha report you reviewed in Settings. Use All to see them together and Portfolio to resolve overlaps. Removing a saved holding leaves your broker shares and watchlist intact.'],
  '/watchlist': ['Watchlist', 'Follow up to 25 NSE symbols. Choose Why? for available evidence. Unfollowing leaves your investments unchanged.'],
  '/portfolio': ['Portfolio', 'Switch between Combined, Zerodha and Manual to check ownership. Use Same shares for a duplicate record or Separate investments for additional shares. Covered figures include only the holdings with usable prices.'],
  '/opportunities': ['Research priority', 'Review unusual price or volume changes. Check the company’s disclosures before drawing conclusions about the cause.'],
  '/scanner': ['Scanner', 'Choose a price or volume threshold and check how many stocks had enough data. Personal results cover your investments and watchlist. Market-wide results use the supplied universe.'],
  '/radar': ['Order radar', 'Enter a dated order-book snapshot and choose an imbalance threshold. A single observation cannot establish momentum.'],
  '/heatmap': ['Sector heatmap', 'Compare sector index changes with the equal-weight moves of supplied stocks. Select a stock group to see its constituents.'],
  '/filter': ['Stock filter', 'Set only the bounds you need. Choose your saved stocks or all supplied stocks. Missing indicators can reduce coverage.'],
  '/alerts': ['Alerts', 'Save a condition for later review. Mark or pause it in the editor. These rules do not send automatic notifications.'],
  '/journal': ['Trade journal', 'Record a paper trade, enter an exit price to close it, then filter or export your records. Check quantities and prices before saving.'],
  '/strategies': ['Strategy builder', 'Save one condition per draft. Backtesting supports price thresholds and whole shares. Drafts never place orders.'],
  '/backtest': ['Backtesting', 'Select a saved price draft and paste daily candles in date order. Check the cost assumptions and simulated fills before interpreting results.'],
  '/trades': ['Trade history', 'Review open and closed paper trades. The Trading dashboard shows any authorized broker activity separately.'],
  '/attribution': ['Performance attribution', 'Check completed paper outcomes and open trade counts. These records cannot establish how much a strategy improved a return.'],
  '/dashboard': ['Trading dashboard', 'Review paper results and saved drafts. Open Zerodha activity for read-only orders and net positions. Delivery holdings belong in Portfolio.'],
};
