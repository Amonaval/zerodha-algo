# EquitySaar (working name)

TECH02B boundary checkpoint at 216d304 (15 Dec 2026): trusted Axios URI validation and scoped profile_auth sign-out, extracted static-client routing with JSON API 404 and missing asset/non-HTML fallback tests. [CI 49560973280](https://github.com/Amonaval/zerodha-algo/actions/runs/49560973280) Node26.15.0 and 24.24.0 both PASS: engine-strict frozen installs, backend 24/24, frontend 24/24 (3 suites), strict CRA builds, input integrity. Container build still in progress at evidence capture; recheck same run before next work. Audit 49560973657 completed successfully; no dependency versions changed. Explicit external API origins no longer receive profile credentials; use same-origin proxy (existing loopback dev exception only). Browser/actual app startup and socket integration remain unverified. TECH02B remains open: next implement verified Vite/React plugin/Vitest/standalone lint dependency and source migration; no fabricated locks. Fresh session recommended for this architectural transition. No main merge, deployment, data or cloud mutation.

TECH02A source inventory complete (15 Dec 2026): [.plans/TECH02A_CRA_PARITY.md](https://github.com/Amonaval/zerodha-algo/blob/ds01-ds06-ui-transformation/.plans/TECH02A_CRA_PARITY.md) records all 16 production routes + dev playground, CRA entry/JSX/public env, API/WS proxy and static serving, test/lint/lock contract, browser fixture plan and baseline defects (cross-origin token attachment, exact /api and missing asset fallback). Browser/screenshot baseline unexecuted; must be verified in TECH02B/TECH05A. No source runtime changes in this inventory. Next TECH02B (High); preserve React18/MUI5/Router6, root commands and client/build. TECH01 verified on c616aaf; see evidence above/below.

TECH01 CLOSED (15 Dec 2026): candidate [49558885053](https://github.com/Amonaval/zerodha-algo/actions/runs/49558885053) at `424f2f7` and promotion [49559698889](https://github.com/Amonaval/zerodha-algo/actions/runs/49559698889) at `c616aaf` passed on Node26.15.0 and 24.24.0, npm11.21.3, engine-strict frozen root/client installs, backend 21/21, frontend 4/4 (2 suites), strict CRA build and lock integrity. Docker build and isolated artifact/runtime/syntax check passed on Node26.15.0/npm11.21.3, without app startup, publish or deploy. [Audit 49559697258](https://github.com/Amonaval/zerodha-algo/actions/runs/49559697258) root full 21/prod 19 (3 critical,9 high prod); client full 97/prod 6 (0 critical,3 high prod), unchanged. Targeted update candidate 49559697654 green; no further lock changes promoted. Node26 primary, Node24 fallback, npm11 retained; only root engine metadata changed in locks. Browser/host/app startup/restore/real broker acceptance pending; critical production findings remain release blockers. TECH02A inventory complete; next TECH02B.

**Start here:** [Architecture](ARCHITECTURE.md) · [Developer guide](DEVELOPER_GUIDE.md) · [Roadmap](.plans/MASTER_ROADMAP.md) · [Next mission](.product/03_NEXT_MISSION.md) · [Modernization plan](.plans/TECH_MODERNIZATION.md) · [Security and reliability](docs/SECURITY_AND_RELIABILITY.md) · [User guide](docs/USER_GUIDE.md)

Verified baseline 7576375: CI 49554165652 passed Node22.23.5/npm10.9.9, backend 21/21, frontend 4/4, strict CRA build. Audit 49554165775 root full 21/prod 19 (3 critical,9 high); client full 97/prod 6 (0 critical,3 high). Runtime/host/browser acceptance remains pending.

TECH00 approved plan: Node26 primary/24 fallback, CRA-to-Vite, Express5, supported React/MUI/router, TanStack Query and modern verification before MU01B. TECH01 Node26 runtime verified; TECH02B next. See .plans/TECH_MODERNIZATION.md. The product is a daily equity research tool; live orders and public multi-user hosting are not enabled or authorized.

Personal equity research and daily watchlist intelligence. Previously Algo-X. The repository and persistent storage identifiers are unchanged. Working name pending trademark and domain clearance.


## Legacy reference
The sections below describe inherited capabilities, not current product scope or authorization. Do not enable real trading, global broker or strategy engines, or use historical instructions to bypass current configuration.

## Features

### Core Features
- ✅ Real-time market data streaming via WebSocket
- ✅ Advanced stock filtering with multiple parameters (price, volume, RSI, buyers/sellers ratio)
- ✅ Technical indicators (RSI, Moving Averages, VWAP, Volume analysis)
- ✅ Strategy engine for automated trading signals
- ✅ Order management and execution
- ✅ Trade history and performance tracking
- ✅ Real-time monitoring dashboard

### Advanced Features
- 📊 Order book depth analysis (buyer/seller pressure)
- 🎯 Multi-timeframe analysis
- 📈 Support/Resistance zone detection
- 🔔 Real-time alerts and notifications
- 📱 Responsive UI for monitoring across devices
- 🔒 Risk management (max positions, order value limits)
- 📝 Comprehensive logging and error handling

## Technology Stack

### Backend
- **Node.js** + Express.js
- **Kite Connect API** for trading operations
- **WebSocket** for real-time data streaming
- **MongoDB** for data persistence
- **Socket.io** for client-server real-time communication

### Frontend
- **React** with hooks
- **Material-UI** for UI components
- **Chart.js / Lightweight Charts** for visualization
- **Socket.io-client** for real-time updates
- **Axios** for API calls

## Project Structure

```
kite-algo-trading/
├── backend/
│   ├── server.js                 # Express server entry point
│   ├── config/
│   │   ├── kite.config.js       # Kite Connect configuration
│   │   └── db.config.js         # Database configuration
│   ├── controllers/
│   │   ├── market.controller.js  # Market data endpoints
│   │   ├── order.controller.js   # Order management
│   │   └── strategy.controller.js # Strategy operations
│   ├── services/
│   │   ├── kite.service.js       # Kite API wrapper
│   │   ├── ticker.service.js     # WebSocket ticker management
│   │   ├── indicators.service.js # Technical indicators
│   │   ├── strategy.service.js   # Strategy engine
│   │   └── order.service.js      # Order execution
│   ├── models/
│   │   ├── Stock.model.js        # Stock schema
│   │   ├── Strategy.model.js     # Strategy schema
│   │   ├── Trade.model.js        # Trade history schema
│   │   └── Watchlist.model.js    # Watchlist schema
│   ├── routes/
│   │   ├── market.routes.js
│   │   ├── order.routes.js
│   │   └── strategy.routes.js
│   └── utils/
│       ├── logger.js             # Winston logger
│       └── helpers.js            # Helper functions
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Dashboard/
│   │   │   ├── StockFilter/
│   │   │   ├── OrderBook/
│   │   │   ├── StrategyBuilder/
│   │   │   └── TradeHistory/
│   │   ├── services/
│   │   │   ├── api.service.js
│   │   │   └── socket.service.js
│   │   ├── hooks/
│   │   │   └── useStocks.js
│   │   ├── utils/
│   │   └── App.js
│   └── package.json
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Installation

### Prerequisites
- Node.js 22 (current verified CI/Docker baseline) and npm; Node 26 is planned in TECH01
- MongoDB and Zerodha credentials are optional for the daily-data and demo paths

### Steps

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd AlgoTrading
   ```

2. **Install dependencies**
   ```bash
   npm ci && npm ci --prefix client
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # For sample data set DEMO_MODE=true; otherwise start in daily-data mode.
   ```

4. **Optional MongoDB** — only set MONGODB_URI for database-dependent legacy functions. No implicit localhost connection.

5. **Run the application**
   ```bash
   # Development mode (backend + frontend)
   npm run dev:all

   # Or run separately
   npm run dev      # Backend only
   npm run client   # Frontend only
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000; health: http://localhost:5000/health
   - Production: npm run build && npm start serves the built UI at port 5000. Restart after building.

## Getting Kite Connect Credentials

1. Sign up for Kite Connect at https://kite.trade
2. Create an app to get API Key and API Secret
3. Generate access token using login flow
4. Add credentials to `.env` file

## Usage

### Basic Workflow

1. **Configure Watchlist**: Add stocks you want to monitor
2. **Set Filters**: Configure filter parameters (RSI range, volume threshold, etc.)
3. **Create Strategy**: Define buy/sell conditions
4. **Enable Auto-Trading**: Turn on automated execution (use with caution!)
5. **Monitor**: Watch real-time data and executed trades

### Example Strategies

**Breakout Strategy**
- Volume > 2x average volume
- Price breaking resistance with strong buying pressure
- RSI between 50-70

**Reversal Strategy**
- RSI oversold (<30) or overbought (>70)
- Divergence in price and volume
- Price near support/resistance zones

## API Documentation

### Market Data Endpoints

```
GET  /api/market/instruments       # Get all instruments
GET  /api/market/quote/:symbol     # Get quote for symbol
POST /api/market/watchlist         # Add to watchlist
GET  /api/market/watchlist         # Get watchlist
```

### Order Endpoints

```
POST /api/orders/place             # Place order
GET  /api/orders/history           # Order history
GET  /api/orders/positions         # Get positions
DELETE /api/orders/:orderId        # Cancel order
```

### Strategy Endpoints

```
POST /api/strategy/create          # Create strategy
GET  /api/strategy/list            # List strategies
PUT  /api/strategy/:id/toggle      # Enable/disable strategy
GET  /api/strategy/signals         # Get active signals
```

## Safety Features

- **Paper Trading Mode**: Test strategies without real money
- **Risk Limits**: Max positions, order value, risk per trade
- **Kill Switch**: Emergency stop for all trading
- **Position Limits**: Prevent over-exposure
- **Logging**: Complete audit trail

## Performance Optimization

- WebSocket connection pooling
- Data caching for frequently accessed instruments
- Efficient technical indicator calculation
- Database indexing for fast queries
- Rate limiting to respect Kite API limits

## Roadmap

- [ ] Backtesting engine
- [ ] More technical indicators (MACD, Bollinger Bands, etc.)
- [ ] Machine learning-based predictions
- [ ] Multi-account support
- [ ] Mobile app
- [ ] Options trading support
- [ ] Portfolio analytics

## Disclaimer

**IMPORTANT**: This software is for educational purposes. Trading in financial markets involves significant risk. The developers are not responsible for any financial losses incurred while using this software. Always test thoroughly in paper trading mode before using real money.

## License

MIT License - See LICENSE file for details

## Support

For issues and questions, please open an issue on GitHub.

## Current feature branch verification
Run `npm ci`, `npm ci --prefix client`, then `npm run verify:local` on a machine with package access. See `.plans/QA01_RUNTIME_ACCEPTANCE.md`. Connect Zerodha from Today or Settings only after configuring the read-only broker flow in `.plans/DS09_BROKER_SETUP.md`. No real orders or Telegram delivery by default.
