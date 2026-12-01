// Plain-language help for each page. Keep claims in sync with what the code actually does.
// Fields: title, what (what it is), how (steps), value (how it helps you), notes (limits / what to expect).

const NEEDS_KITE = 'Needs a live Zerodha Kite connection and market hours. Without Kite (or outside 9:15–15:30 IST) it stays empty in Live mode — that is expected, not a bug. Demo mode shows sample data so you can see how it behaves.';

export const HELP = {
  '/': {
    title: 'Today',
    what: 'Your morning summary: how the market is doing, what changed, and a few stocks worth a closer look.',
    how: ['Read the market strip first (NIFTY, BANK NIFTY, VIX) to get the mood.', 'Check “What Changed” for stocks whose condition shifted.', 'Open a research candidate and press “Why?” to see the reasons.'],
    value: 'Saves you from scanning dozens of screens. It tells you what deserves attention and why, in under a minute.',
    notes: ['Market data is about 15 minutes delayed (free Yahoo Finance feed).', 'Nothing here is a buy/sell recommendation.'],
  },
  '/my-stocks': {
    title: 'My Stocks',
    what: 'The stocks you follow, with where each one stands (trend and momentum) as of the last close.',
    how: ['Type an NSE symbol (e.g. INFY) and press Add — up to 25 stocks.', 'Press “Why?” to see the signals behind a stock’s status.', 'Use the bin icon to stop following a stock.'],
    value: 'One place to keep an eye on the stocks you care about without opening charts.',
    notes: ['Data is daily and refreshed around 8:30 AM and 4:30 PM IST.', 'The trend/momentum labels describe the past; they do not predict the future.'],
  },
  '/portfolio': {
    title: 'Portfolio Intelligence',
    what: 'Health check of the stocks you actually own: which need attention, how concentrated you are in one sector, and which holdings move together.',
    how: ['Under “My holdings” enter symbol, quantity and your average buy price, then Add / update.', 'Click a holding to edit it; ✕ removes it.', 'Read the health label (URGENT / WATCH / REVIEW / HOLD) and the reason next to it.'],
    value: 'Shows hidden risk — e.g. 60% of your money in banks — and flags holdings whose setup has weakened.',
    notes: ['Prices are as of the last daily close.', 'Real holdings live in Live mode; Demo mode shows sample holdings only.'],
  },
  '/opportunities': {
    title: 'Research Priority',
    what: 'A ranked list of stocks that deserve your research time today. The number is a priority score, not a prediction.',
    how: ['Expand a card to see the five factor scores (trend, momentum, volume, strength vs NIFTY, volatility).', 'Open “Why This Stock” for the evidence in plain English.', 'Use the “Paper Trade” tab to practise the idea with virtual money.'],
    value: 'Turns “which stocks should I look at?” into a short, explained list.',
    notes: ['High priority ≠ buy. It means “worth 5 minutes of research”.'],
  },
  '/scanner': {
    title: 'Market Scanner & Watch',
    what: 'Scans the market against ready-made conditions (templates) such as “Momentum Burst” or “Oversold Reversal” and lists the stocks that match right now.',
    how: [
      'Click a template card to run it. Matching stocks appear below with RSI, volume and other values.',
      'Click the eye icon on a template to WATCH it. The scanner then re-runs that template every 2 minutes in the background.',
      'When a stock matches that was NOT matching in the previous check, you get a “new match” alert.',
    ],
    value: 'Instead of looking for setups all day, you tell the app what you care about and it tells you when one appears.',
    notes: [
      'Where you are notified: (1) the “new match” feed on this page, (2) a desktop/browser notification — allow notifications when the browser asks, (3) a Telegram message if you set up Telegram in Settings.',
      'Only NEW matches alert you; stocks that keep matching do not repeat.',
      'Watches live in server memory: they are cleared if the server restarts, so turn them on again.',
      NEEDS_KITE,
    ],
  },
  '/radar': {
    title: 'Order Flow Radar',
    what: 'Looks at the live order book (the queue of waiting buy and sell orders) and lists stocks where buyers clearly outweigh sellers.',
    how: ['Stocks appear automatically; the list refreshes about every 2 seconds.', 'Buy Qty / Sell Qty show the waiting orders; the score blends buyer dominance (60%) with intraday price momentum (40%).', 'Use “Config” to change the imbalance threshold (default 30%: buyers ≥ 30% more than sellers).'],
    value: 'Early hint of where demand is building, before it fully shows up in the price. Best used to decide what to look at, not what to buy.',
    notes: ['Order books can change in seconds and can be manipulated; treat it as a clue, not a signal.', NEEDS_KITE],
  },
  '/heatmap': {
    title: 'Sector Heatmap',
    what: 'Shows which sectors (IT, Banking, Pharma…) are up or down today, as coloured tiles.',
    how: ['Green = sector up, red = sector down; darker = bigger move.', 'Click a tile to see the stocks inside it (when Kite is connected).', 'Press Refresh to reload.'],
    value: 'Tells you where money is flowing, so you can tell whether your stock is moving with its sector or on its own.',
    notes: ['Without Kite, Live mode shows real sector-index moves from Yahoo Finance (≈15 min delayed) but not individual stocks.'],
  },
  '/filter': {
    title: 'Stock Filter',
    what: 'Narrow a list of stocks by indicator values (RSI, volume, buyer ratio, price range).',
    how: ['Set the ranges you want and apply.', 'Results update as live data arrives.'],
    value: 'A manual, do-it-yourself screen when none of the Scanner templates fit your idea.',
    notes: ['Uses the live price feed, so it needs Kite in Live mode.'],
  },
  '/alerts': {
    title: 'Alerts',
    what: 'Get notified when a stock’s price or an indicator crosses a level you choose.',
    how: ['Pick a symbol, a condition (e.g. price above 1500) and save.', 'Triggered alerts appear here and go to Telegram if configured.'],
    value: 'Lets you step away from the screen and still not miss a level you care about.',
    notes: ['Alerts are evaluated on live ticks, so they need the live feed (Kite) to fire in Live mode.'],
  },
  '/journal': {
    title: 'Trade Journal & Paper Portfolio',
    what: 'Your practice account. Buy and sell stocks with virtual money (₹1,00,000 by default) and track how you are doing overall.',
    how: [
      'Press “New paper trade”, enter a symbol and quantity. Leave price blank to use the current market price.',
      'Use the ✓ icon to sell/close, the pencil to edit (quantity, price, stop loss, target, notes) and the bin to delete a trade.',
      'The summary cards show cash, invested amount, open P&L, realised P&L and total return.',
    ],
    value: 'A safe way to learn: test ideas on live market prices, see your hit-rate and mistakes, without risking money.',
    notes: ['Long trades only (buy then sell). Brokerage, taxes and slippage are not modelled, so real results will be a little lower.', 'Prices are daily data, about 15 minutes delayed.', 'Live (Zerodha) trades appear in the “Live Trades” tab and cannot be edited here.'],
  },
  '/strategies': {
    title: 'Strategies',
    what: 'Rules that can generate buy/sell signals automatically (Advanced).',
    how: ['Adopt one from the Strategy Library in Settings or create your own.', 'Activate it to start receiving signals.'],
    value: 'For users who want rule-based paper trading experiments.',
    notes: ['Win rates in the library are illustrative, not measured results.'],
  },
  '/backtest': {
    title: 'Backtest',
    what: 'Replays a strategy on past prices to see how it would have behaved.',
    how: ['Choose a strategy, symbol and period, then run.', 'Compare in-sample vs out-of-sample results.'],
    value: 'Helps you reject ideas that never worked before you try them.',
    notes: ['Demo mode uses synthetic prices — results are illustrative only. Past results do not guarantee future results.'],
  },
  '/trades': {
    title: 'Trade History',
    what: 'A plain list of executed trades with profit and loss.',
    how: ['Filter by date or strategy.'],
    value: 'Quick record-keeping.',
    notes: [],
  },
  '/attribution': {
    title: 'Performance Attribution',
    what: 'Checks whether trades taken from Algo-X ideas did better than your other trades.',
    how: ['Place paper trades from the Research Priority page so they are tagged.', 'Compare score bands and outcomes here.'],
    value: 'Answers “is this tool actually helping me?” with your own data.',
    notes: ['Needs a reasonable number of closed trades; small samples are labelled as unreliable.'],
  },
  '/dashboard': {
    title: 'Trading Dashboard',
    what: 'Live prices, indicators and strategy signals for a watchlist (Advanced).',
    how: ['Pick a watchlist and watch signals update.'],
    value: 'A busy, real-time view for active traders.',
    notes: ['Needs the live feed (Kite) in Live mode.'],
  },
};
