/**
 * PaperPortfolioService — manual practice trading with virtual money.
 *
 * Thin layer over the profile trades file (mode-aware: trades.json / trades.demo.json),
 * which is also what the Journal and Attribution read. Long-only (BUY then close).
 * Prices come from the shared daily snapshot (live: Yahoo, ~15-min delayed; demo: mock).
 * No brokerage, taxes or slippage are modelled.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { tradesFile, PROFILES_DIR } = require('../utils/profile-paths');
const snapshotService = require('./snapshot.service');
const { SerialQueue }=require('../utils/serial-queue');
const { captureDataMode, assertDataMode }=require('../utils/data-mode');
const mutations=new SerialQueue();
const { SECTOR_MAP } = require('../config/sector-mapping');

const r2 = (n) => Math.round(n * 100) / 100;
const fail = (message, status = 400) => Object.assign(new Error(message), { status });

function capitalOf(profile) {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(PROFILES_DIR, profile, 'config.json'), 'utf8'));
    return Number(cfg?.trading?.capital) || 100000;
  } catch (_) { return 100000; }
}

function read(profile) {
  try { return JSON.parse(fs.readFileSync(tradesFile(profile), 'utf8')); }
  catch (err) { if(err.code==='ENOENT')return []; throw err; }
}

function write(profile, trades) {
  const file = tradesFile(profile);
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(trades, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

const isPaper = (t) => t.isPaperTrade !== false;
const isOpen = (t) => isPaper(t) && t.status === 'OPEN' && t.transactionType === 'BUY';

function cashOf(profile, trades) {
  const paper = trades.filter(isPaper);
  const invested = paper.filter(isOpen).reduce((s, t) => s + t.quantity * t.entryPrice, 0);
  const realized = paper.filter(t => t.status === 'COMPLETE').reduce((s, t) => s + (t.pnl || 0), 0);
  return { cash: capitalOf(profile) - invested + realized, invested, realized };
}

function num(v, label, { optional = false } = {}) {
  if ((v === undefined || v === null || v === '') && optional) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) throw fail(`${label} must be a number above 0`);
  return n;
}

async function currentPrice(symbol, scope) {
  assertDataMode(scope);
  try {
    await snapshotService.ensureSymbol(symbol);
  } catch (err) {
    assertDataMode(scope);
    if (err.notFound) throw fail(`${symbol} was not found on NSE`, 404);
  }
  assertDataMode(scope);
  return snapshotService.getLatest(scope.demo)?.symbols?.[symbol]?.price ?? null;
}

// Stable legacy IDs without changing the on-disk format or exposing notes.
function uuid(value) {
  const hex=crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
  return [hex.slice(0,8),hex.slice(8,12),'4'+hex.slice(13,16),'8'+hex.slice(17,20),hex.slice(20,32)].join('-');
}
function portableTrade(t) {
  return {id:t.workspaceId||uuid(t._id),revision:uuid(t),symbol:t.tradingSymbol,
    quantity:String(t.quantity),entryPrice:String(t.entryPrice),openedAt:t.createdAt,
    exitPrice:t.status==='OPEN'?null:String(t.exitPrice),closedAt:t.status==='OPEN'?null:t.closedAt};
}

class PaperPortfolioService {
  readPaper(profile) {
    return read(profile).filter(t=>isPaper(t)&&t.transactionType==='BUY'&&
      (t.status==='OPEN'||t.status==='COMPLETE')).map(portableTrade);
  }

  savePaper(profile, value, close) {
    const scope=captureDataMode();
    return mutations.run(profile,async()=>{
      assertDataMode(scope);
      const trades=read(profile);
      const trade=trades.find(t=>isPaper(t)&&portableTrade(t).id===value.id);
      if(close) {
        if(!trade||!isOpen(trade)||portableTrade(trade).revision!==value.revision)throw fail('conflict',409);
        this._settle(trade,Number(value.exitPrice));
        write(profile,trades);
      } else {
        if(trade||this.readPaper(profile).length>=100)throw fail('conflict',409);
        await this._open(profile,{symbol:value.symbol,qty:value.quantity,price:value.entryPrice},null,scope,value.id);
      }
    });
  }

  async portfolio(profile) {
    const trades = read(profile);
    const snap = snapshotService.getLatest();
    const missing = [...new Set(trades.filter(isOpen).map(t => t.tradingSymbol))].filter(s => !snap?.symbols?.[s]);
    if (missing.length) {
      snapshotService.refresh(missing).catch(() => {}); // display cached positions immediately
    }
    const { cash, invested, realized } = cashOf(profile, trades);

    const positions = trades.filter(isOpen).map(t => {
      const px = snap?.symbols?.[t.tradingSymbol]?.price ?? null;
      const value = px == null ? null : px * t.quantity;
      return {
        id: t._id, symbol: t.tradingSymbol, sector: SECTOR_MAP[t.tradingSymbol] || null,
        qty: t.quantity, entryPrice: t.entryPrice, currentPrice: px,
        pnl: px == null ? null : r2((px - t.entryPrice) * t.quantity),
        pnlPct: px == null ? null : r2((px - t.entryPrice) / t.entryPrice * 100),
        value: value===null ? null : r2(value), stopLoss: t.stopLoss ?? null, target: t.target ?? null, notes: t.notes || '',
        openedAt: t.createdAt,
      };
    });
    const complete = positions.every(p=>p.value!==null);
    const openValue = positions.reduce((s, p) => s + p.value, 0);
    const unrealized = positions.reduce((s, p) => s + (p.pnl || 0), 0);
    const capital = capitalOf(profile);
    const totalValue = cash + openValue;
    return {
      capital, cash: r2(cash), invested: r2(invested), openValue: complete?r2(openValue):null,
      unrealizedPnl: complete?r2(unrealized):null, realizedPnl: r2(realized),
      totalValue: complete?r2(totalValue):null, returnPct: complete?r2((totalValue - capital) / capital * 100):null,
      positions, priceAsOf: snap?.generatedAt || null,
    };
  }

  async open(profile, body, intelligence = null) {
    const scope=captureDataMode();
    return mutations.run(profile,()=>this._open(profile,body,intelligence,scope));
  }
  async _open(profile, body, intelligence, scope, workspaceId) {
    assertDataMode(scope);
    const symbol = String(body.symbol || '').trim().toUpperCase().replace(/\.NS$/, '');
    if (!/^[A-Z0-9&-]{1,20}$/.test(symbol)) throw fail('Invalid symbol');
    const qty = num(body.qty, 'Quantity');
    if (!workspaceId && !Number.isInteger(qty)) throw fail('Quantity must be a whole number');
    let price = num(body.price, 'Price', { optional: true });
    const live = workspaceId ? null : await currentPrice(symbol,scope);   // also validates the symbol exists
    if (price == null) {
      price = live;
      if (price == null) throw fail('No market price available right now — enter a price');
    }
    const stopLoss = num(body.stopLoss, 'Stop loss', { optional: true });
    const target = num(body.target, 'Target', { optional: true });
    if (stopLoss && stopLoss >= price) throw fail('Stop loss must be below the entry price');
    if (target && target <= price) throw fail('Target must be above the entry price');

    assertDataMode(scope);
    const trades = read(profile);
    const { cash } = cashOf(profile, trades);
    const cost = qty * price;
    if (cost > cash) throw fail(`Not enough virtual cash: needs ₹${r2(cost)}, you have ₹${r2(cash)}`);

    const now = new Date().toISOString();
    const trade = {
      _id: `paper_${crypto.randomBytes(6).toString('hex')}`,
      createdAt: now, timestamp: now,
      tradingSymbol: symbol, exchange: 'NSE',
      strategyName: String(body.strategyName || 'Manual paper trade').slice(0, 60),
      transactionType: 'BUY', quantity: qty, entryPrice: workspaceId ? price : r2(price),
      ...(workspaceId?{workspaceId}:{}), exitPrice: null,
      stopLoss, target, status: 'OPEN', pnl: null, pnlPercentage: null,
      isPaperTrade: true, notes: String(body.notes || '').slice(0, 500), source: 'manual',
    };
    if(intelligence){trade.intelligence=intelligence;trade.source='opportunity';}
    trades.push(trade);
    write(profile, trades);
    return trade;
  }

  async close(profile,id,body){
    const scope=captureDataMode();
    return mutations.run(profile,()=>this._close(profile,id,body,scope));
  }
  async _close(profile, id, body, scope) {
    assertDataMode(scope);
    const trades = read(profile);
    const t = trades.find(x => x._id === id && isPaper(x));
    if (!t) throw fail('Paper trade not found', 404);
    if (t.status !== 'OPEN') throw fail('Trade is already closed');
    let exit = num(body.exitPrice, 'Exit price', { optional: true });
    if (exit == null) {
      exit = await currentPrice(t.tradingSymbol,scope);
      if (exit == null) throw fail('No market price available right now — enter an exit price');
    }
    assertDataMode(scope);
    this._settle(t, exit);
    write(profile, trades);
    return t;
  }

  _settle(t, exit) {
    t.exitPrice = t.workspaceId ? exit : r2(exit);
    t.status = 'COMPLETE';
    t.pnl = r2((exit - t.entryPrice) * t.quantity);
    t.pnlPercentage = r2((exit - t.entryPrice) / t.entryPrice * 100);
    t.closedAt = t.closedAt || new Date().toISOString();
  }

  async edit(profile,id,body){
    const scope=captureDataMode();
    return mutations.run(profile,()=>this._edit(profile,id,body,scope));
  }
  async _edit(profile, id, body, scope) {
    assertDataMode(scope);
    const trades = read(profile);
    const t = trades.find(x => x._id === id && isPaper(x));
    if (!t) throw fail('Paper trade not found', 404);
    const before = { qty: t.quantity, entry: t.entryPrice };

    if (body.notes !== undefined) t.notes = String(body.notes).slice(0, 500);
    if (body.stopLoss !== undefined) t.stopLoss = num(body.stopLoss, 'Stop loss', { optional: true });
    if (body.target !== undefined) t.target = num(body.target, 'Target', { optional: true });
    if (body.qty !== undefined) {
      const q = num(body.qty, 'Quantity');
      if (!Number.isInteger(q)) throw fail('Quantity must be a whole number');
      t.quantity = q;
    }
    if (body.entryPrice !== undefined) t.entryPrice = r2(num(body.entryPrice, 'Entry price'));
    if (t.stopLoss && t.stopLoss >= t.entryPrice) throw fail('Stop loss must be below the entry price');
    if (t.target && t.target <= t.entryPrice) throw fail('Target must be above the entry price');

    if (t.status === 'COMPLETE') {
      this._settle(t, body.exitPrice !== undefined ? num(body.exitPrice, 'Exit price') : t.exitPrice);
    } else if (t.quantity * t.entryPrice > before.qty * before.entry) {
      const { cash } = cashOf(profile, trades.filter(x => x !== t));
      if (t.quantity * t.entryPrice > cash) throw fail('Not enough virtual cash for this change');
    }
    write(profile, trades);
    return t;
  }

  async remove(profile,id){
    const scope=captureDataMode();
    return mutations.run(profile,()=>this._remove(profile,id,scope));
  }
  _remove(profile, id, scope) {
    assertDataMode(scope);
    const trades = read(profile);
    const next = trades.filter(x => !(x._id === id && isPaper(x)));
    if (next.length === trades.length) throw fail('Paper trade not found', 404);
    write(profile, next);
  }
}

module.exports = new PaperPortfolioService();
