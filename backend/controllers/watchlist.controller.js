const fs = require('fs');
const path = require('path');
const snapshotService = require('../services/snapshot.service');
const { SerialQueue } = require('../utils/serial-queue');
const mutations = new SerialQueue();

const PROFILES_DIR = path.join(__dirname, '../../profiles');
const NAME_RE = /^[a-z0-9_-]{1,30}$/i;
const SYMBOL_RE = /^[A-Z0-9&-]{1,20}$/;
const MAX_SYMBOLS = 25;

const {watchlistFile:wlPath}=require('../utils/profile-paths');
const {captureDataMode,assertDataMode}=require('../utils/data-mode');
const revision=list=>require('node:crypto').createHash('sha256').update(JSON.stringify(list)).digest('hex');

function readSymbols(name) {
  try { const symbols=JSON.parse(fs.readFileSync(wlPath(name),'utf8')).default; if(!Array.isArray(symbols))throw new Error('Invalid watchlist'); return symbols; }
  catch (err) { if(err.code==='ENOENT')return []; throw err; }
}

function writeSymbols(name, symbols) {
  const tmp = `${wlPath(name,true)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ default: symbols }, null, 2));
  fs.renameSync(tmp, wlPath(name,true));
}

// Validates :name (blocks path traversal) and that the profile exists.
function profileOr404(req, res) {
  const { name } = req.params;
  if (!NAME_RE.test(name) || !fs.existsSync(path.join(PROFILES_DIR, name))) {
    res.status(404).json({ success: false, error: 'Profile not found' });
    return null;
  }
  return name;
}

function view(name) {
  const symbols = readSymbols(name);
  const version=revision(symbols);
  const snap = snapshotService.getLatest();
  return {
    success: true,
    symbols,
    cap: MAX_SYMBOLS,
    snapshotDate: snap?.date || null,
    generatedAt: snap?.generatedAt || null,
    items: symbols.map(s => {
      const entry=snap?.symbols?.[s];
      const status=snap?.invalid?.includes(s)?'invalid':snap?.failed?.includes(s)?'failed':entry?'available':'pending';
      return {...(entry||{symbol:s,pending:true}),status,revision:version};
    }),
  };
}

exports.get = (req,res) => {
  const name=profileOr404(req,res); if(!name)return;
  try{res.json(view(name));}catch(_){res.status(500).json({success:false,error:'Watchlist could not be read'});}
};
exports.add = async (req,res) => {
  const name=profileOr404(req,res); if(!name)return;
  const mode=captureDataMode();
  const symbol=String(req.body?.symbol||'').trim().toUpperCase().replace(/\.NS$/,'');
  if(!SYMBOL_RE.test(symbol))return res.status(400).json({success:false,error:'Invalid symbol'});
  try {
    await mutations.run(name,async()=>{
      const symbols=readSymbols(name);
      if(symbols.includes(symbol))return res.json(view(name));
      if(symbols.length>=MAX_SYMBOLS)return res.status(400).json({success:false,error:`Watchlist is limited to ${MAX_SYMBOLS} stocks`});
      try{await snapshotService.ensureSymbol(symbol);}
      catch(err){if(err.notFound)return res.status(404).json({success:false,error:`${symbol} was not found on NSE`});}
      assertDataMode(mode);
      if(revision(symbols)!==revision(readSymbols(name)))return res.status(409).json({code:'conflict'});
      writeSymbols(name,[...symbols,symbol]);
      return res.json(view(name));
    });
  } catch(err){res.status(err.status||500).json({success:false,error:'Watchlist could not be saved'});}
};
exports.remove = async (req,res) => {
  const name=profileOr404(req,res);if(!name)return;
  const mode=captureDataMode();
  const symbol=String(req.params.symbol||'').toUpperCase();
  try{await mutations.run(name,async()=>{
    assertDataMode(mode);
    const list=readSymbols(name);
    if(req.query.revision&&revision(list)!==req.query.revision)return res.status(409).json({code:'conflict'});
    writeSymbols(name,list.filter(s=>s!==symbol));
    return res.json(view(name));
  });}
  catch(err){res.status(err.status||500).json({success:false,error:'Watchlist could not be saved'});}
};
