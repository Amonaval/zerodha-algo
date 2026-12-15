// CI-only, disposable MongoDB; never accept a supplied external database URI.
const assert = require('node:assert/strict');
if (process.env.CI !== 'true' || process.env.EQUITYSAAR_MONGO_FIXTURE !== '1') {
  throw new Error('Requires the isolated CI Mongo fixture');
}
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27029/equitysaar_ci_compat';
process.env.DEMO_MODE = 'false';
process.env.DEMO_MODE_DB = 'false';
const connect = require('../backend/config/db.config');
const mongoose = require('mongoose');
const Stock = require('../backend/models/Stock.model');
const Strategy = require('../backend/models/Strategy.model');
const Trade = require('../backend/models/Trade.model');
const Watchlist = require('../backend/models/Watchlist.model');

async function run() {
  try {
    await connect();
    assert.equal(mongoose.connection.readyState, 1);
    if (process.argv[2] === 'seed') {
      const stock = await Stock.create({ instrumentToken: 101, tradingSymbol: 'FIXTURE', exchange: 'NSE', lastPrice: 12.5 });
      await stock.addToHistory(12.5, 100);
      const strategy = await Strategy.create({ name: 'fixture', userId: 'fixture', tradeConfig: { transactionType: 'BUY' } });
      const trade = await Trade.create({ strategyId: strategy._id, tradingSymbol: 'FIXTURE', exchange: 'NSE', transactionType: 'BUY', quantity: 5, entryPrice: 10 });
      await trade.calculatePnL(12);
      const list = await Watchlist.create({ name: 'fixture', userId: 'fixture' });
      await list.addInstrument({ instrumentToken: 101, tradingSymbol: 'FIXTURE', exchange: 'NSE' });
    } else if (process.argv[2] === 'verify') {
      const stock = await Stock.findOne({ instrumentToken: 101 });
      assert.equal(stock.history[0].price, 12.5);
      await stock.updateTick({ last_price: 15.25 });
      assert.equal((await Stock.findById(stock._id).lean()).lastPrice, 15.25);
      const trade = await Trade.findOne({ tradingSymbol: 'FIXTURE' }).populate('strategyId');
      assert.equal(trade.pnl, 10);
      assert.equal(trade.strategyId.name, 'fixture');
      const strategy = await Strategy.findOne({ name: 'fixture' });
      await strategy.incrementSignals();
      assert.equal((await Strategy.findById(strategy._id)).stats.totalSignals, 1);
      const list = await Watchlist.findOne({ name: 'fixture' });
      assert.deepEqual(list.getInstrumentTokens(), [101]);
      await list.removeInstrument(101);
      assert.deepEqual((await Watchlist.findById(list._id)).getInstrumentTokens(), []);
    } else throw new Error('Unknown fixture phase');
    console.log('Mongo compatibility fixture passed:', process.argv[2], mongoose.version);
  } finally {
    await mongoose.disconnect();
  }
}
run().catch(error => { console.error(error.message); process.exitCode = 1; });
