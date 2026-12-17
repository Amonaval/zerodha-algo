'use strict';
const { exactObject, holding, symbol, revision, fail, MAX_WATCHLIST } = require('./contract');
const { previewCsv } = require('./csv');
const {profile,paperEntry,paperClose}=require('./personal-contract');
const {virtualPortfolio}=require('./virtual-contract');
const {validateRule}=require('./rules-contract.mjs');
const {parseBackup,confirmationDigest}=require('./migration-contract');
function mountWorkspaceRoutes(app, authorized, brokerPreview = null, adminPreview = null, marketPreview = null) {
  const prefix = '/api/account/workspace';
  const get = (suffix, action) => app.get(prefix + suffix, (req,res) => authorized(req,res,action));
  const post = (suffix, action) => app.post(prefix + suffix, (req,res) => authorized(req,res,action));
  // Status is entirely local; reuse the verified workspace request rather
  // than performing another upstream Supabase identity verification.
  const brokerStatus = session => {
    if (!brokerPreview) return {available:false,synthetic:false,state:'approval_required',reason:'personal_disabled'};
    try { return brokerPreview.status(session); }
    catch { return {available:false,synthetic:false,state:'unavailable',reason:'status_unavailable'}; }
  };
  const adminAccess = session => {
    try { return adminPreview?.canRead(session.subject) === true; } catch { return false; }
  };
  get('', async (repo,body,session) => {
    const data=await repo.read();
    let market=null;
    if(marketPreview)try{market=await marketPreview.read([...new Set([...data.holdings,...data.watchlist].map(row=>row.symbol))]);}catch{/* optional source must not block private workspace */}
    return {...data,brokerStatus:brokerStatus(session),...(adminAccess(session)?{adminAccess:true}:{}),...(marketPreview?{market}: {})};
  });
  post('/guest-import/preview',async(repo,body,session)=>{
    exactObject(body,['backup']);
    const {payload,digest,summary}=parseBackup(body.backup);
    const state=await repo.importGuest(payload,digest,false);
    return {state,summary,name:payload.name,digest:confirmationDigest(digest,session)};
  });
  post('/guest-import/confirm',async(repo,body,session)=>{
    exactObject(body,['backup','digest']);
    const {payload,digest,summary}=parseBackup(body.backup);
    if(body.digest!==confirmationDigest(digest,session))throw fail('preview_changed',409);
    const state=await repo.importGuest(payload,digest,true);
    if(state==='conflict')throw fail('preview_conflict',409);
    return {state,summary};
  });
  mountPersonalRoutes(get,post);
  get('/holdings', async repo => ({rows:await repo.readHoldings()}));
  get('/watchlist', async repo => ({
    rows:await repo.readWatchlist(),cap:MAX_WATCHLIST,
  }));
  get('/broker/status', (repo,body,session) => brokerStatus(session));
  if (brokerPreview) {
    post('/broker/start', (repo,body,session) => { exactObject(body,[]); return brokerPreview.start(session); });
    post('/broker/holdings', (repo,body,session) => { exactObject(body,[]); return brokerPreview.holdings(session); });
    if(typeof brokerPreview.activity==='function')post('/broker/activity',(repo,body,session)=>{exactObject(body,[]);return brokerPreview.activity(session);});
    post('/broker/disconnect', (repo,body,session) => { exactObject(body,[]); return brokerPreview.disconnect(session); });
  }
  post('/holdings/add', async (repo, body) => {
    const row = holding(body);
    await repo.addHoldings([row], 'manual');
    return { saved: true };
  });
  post('/holdings/preview', async (repo, body) => {
    exactObject(body, ['csv']);
    return previewCsv(repo, body.csv);
  });
  post('/holdings/import', async (repo, body) => {
    exactObject(body, ['csv','digest']);
    const preview = await previewCsv(repo, body.csv);
    if (body.digest !== preview.digest) throw fail('preview_changed',409);
    if (!preview.canImport) throw fail('preview_conflict',409);
    await repo.addHoldings(preview.rows.map(({ symbol,quantity,avgPrice }) => ({ symbol,quantity,avgPrice })), 'csv');
    return { saved: true, imported: preview.rows.length };
  });
  post('/holdings/update', async (repo, body) => {
    exactObject(body, ['symbol','quantity','avgPrice','revision']);
    const { revision: old, ...data } = body;
    await repo.updateHolding(holding(data), revision(old));
    return { saved: true };
  });
  post('/holdings/remove', async (repo, body) => {
    exactObject(body, ['symbol','revision']);
    await repo.removeHolding(symbol(body.symbol), revision(body.revision));
    return { saved: true };
  });
  post('/watchlist/add', async (repo, body) => {
    exactObject(body, ['symbol']);
    await repo.addWatch(symbol(body.symbol));
    return { saved: true };
  });
  post('/watchlist/remove', async (repo, body) => {
    exactObject(body, ['symbol','revision']);
    await repo.removeWatch(symbol(body.symbol), revision(body.revision));
    return { saved: true };
  });
}
function mountPersonalRoutes(get,post) {
  get('/rules',async repo=>({rows:await repo.readRules()}));
  post('/rules/save',async(repo,body)=>{
    exactObject(body,['rule','revision']);
    await repo.saveRule(validateRule(body.rule),body.revision===null?null:revision(body.revision));
    return {saved:true};
  });
  post('/rules/remove',async(repo,body)=>{
    exactObject(body,['id','revision']);
    await repo.removeRule(revision(body.id),revision(body.revision));
    return {saved:true};
  });
  get('/virtual',async repo=>({rows:await repo.readVirtual()}));
  post('/virtual/save',async(repo,body)=>{
    exactObject(body,['portfolio','revision']);
    await repo.saveVirtual(virtualPortfolio(body.portfolio),body.revision===null?null:revision(body.revision));
    return {saved:true};
  });
  post('/virtual/remove',async(repo,body)=>{
    exactObject(body,['id','revision']);
    await repo.removeVirtual(revision(body.id),revision(body.revision));
    return {saved:true};
  });
  get('/preferences',async repo=>({profile:await repo.readPreferences()}));
  post('/preferences/save',async(repo,body)=>{
    exactObject(body,['profile','revision']);
    await repo.savePreferences(profile(body.profile),body.revision===null?null:revision(body.revision));
    return {saved:true};
  });
  get('/paper',async repo=>({rows:await repo.readPaper()}));
  post('/paper/open',async(repo,body)=>{await repo.openPaper(paperEntry(body));return {saved:true};});
  post('/paper/close',async(repo,body)=>{await repo.closePaper(paperClose(body));return {saved:true};});
}
module.exports = { mountWorkspaceRoutes, mountPersonalRoutes };
