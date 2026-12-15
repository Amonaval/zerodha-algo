'use strict';
// Explicitly operator-run DEV acceptance, never called on startup or in CI
// against a real provider. Only publishable key and two disposable users.
const { randomBytes } = require('node:crypto');
const { createProvider } = require('../hosted-auth/provider');
const { createVerifiedIdentity } = require('../middleware/verified-identity');
const { createWorkspaceRepository } = require('./repository');

function check(condition, code) {
  if (!condition) throw new Error(code);
}
function readConfig(env) {
  const url = env.HOSTED_AUTH_URL || '';
  const key = env.HOSTED_AUTH_PUBLISHABLE_KEY || '';
  const project = /^https:\/\/([a-z0-9-]+)\.supabase\.co$/.exec(url)?.[1];
  check(project && env.ES_ACCEPTANCE_DEV_PROJECT === project &&
    env.ES_ACCEPTANCE_DISPOSABLE_ACCOUNTS_ACK === 'true' &&
    env.HOSTED_AUTH_REGISTRATION_CLOSED_ACK === 'true' &&
    /^sb_publishable_[A-Za-z0-9_-]+$/.test(key), 'invalid_acceptance_config');
  const users = ['A','B'].map(label => ({
    email: (env['ES_ACCEPTANCE_' + label + '_EMAIL'] || '').trim().toLowerCase(),
    password: env['ES_ACCEPTANCE_' + label + '_PASSWORD'] || '',
  }));
  check(users.every(u => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email) && u.email.length <= 254 &&
    u.password.length > 0 && u.password.length <= 1024) && users[0].email !== users[1].email, 'two_disposable_accounts_required');
  return { url,key,users };
}
async function runAcceptance({ env, request = fetch, mark = () => {}, random = () => randomBytes(6).toString('hex').toUpperCase() }) {
  const { url,key,users } = readConfig(env);
  const provider = createProvider({ ...env, HOSTED_AUTH_ENABLED:'true', HOSTED_AUTH_PASSWORD:'true' }, request);
  const repository = createWorkspaceRepository({ url,key,request });
  const verify = createVerifiedIdentity({ getUser: token => provider.getUser(token) });
  const sessions = [];
  const marker = 'ESQA' + random();
  check(/^ESQA[A-F0-9]{12}$/.test(marker), 'invalid_fixture_marker');
  const symbol = marker + 'A';
  const otherSymbol = marker + 'B';
  let phase = 'authentication';
  let failure = null;
  let beganWrites = false;
  let cleanupFailed = false;
  async function login(credentials) {
    const issued = await provider.signInPassword(credentials.email,credentials.password);
    const token = issued?.data?.access_token;
    check(typeof token === 'string' && token.length <= 8000 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token), 'password_login_failed');
    const session = { token, subject:null, revoked:false };
    sessions.push(session);
    const req = { headers:{ authorization:'Bearer '+token } };
    const sink = { set(){return this;}, status(){return this;}, json(){return this;} };
    let accepted = false;
    await verify(req,sink,()=>{accepted=true;});
    check(accepted, 'verified_identity_required');
    session.subject = req.identity.subject;
    return session;
  }
  const scoped = session => repository.forIdentity(session);
  async function direct(session, table, method, filters={}, body) {
    const query = new URLSearchParams({select:'user_id,symbol',...filters});
    const res = await request(url+'/rest/v1/'+table+'?'+query,{
      method,redirect:'error',signal:AbortSignal.timeout(5000),
      headers:{apikey:key,'Content-Type':'application/json',Prefer:'return=representation',
        ...(session?{Authorization:'Bearer '+session.token}:{})},
      ...(body===undefined?{}:{body:JSON.stringify(body)}),
    });
    // Only parse successful responses; error details can contain private data.
    return { status:res.status, rows:res.ok?await res.json():null };
  }
  const denied = result => [401,403].includes(result.status);
  const hidden = result => denied(result) || (result.status===200 && Array.isArray(result.rows) && result.rows.length===0);
  const filter = (subject,value) => ({user_id:'eq.'+subject,mode:'eq.live',exchange:'eq.NSE',symbol:'eq.'+value});
  const fixture = {symbol,quantity:'7.1250',avgPrice:'1234.5678'};
  let alice,bob;
  try {
    alice=await login(users[0]); bob=await login(users[1]);
    check(alice.subject!==bob.subject,'identities_not_distinct');
    mark('PASS two confirmed password identities');
    phase='empty_disposable_accounts';
    const [a,b]=await Promise.all([scoped(alice).read(),scoped(bob).read()]);
    check([a,b].every(x=>x.holdings.length===0&&x.watchlist.length===0),'accounts_must_be_empty');
    for (const table of ['es_holdings','es_watchlist']) {
      const anonymous=await direct(null,table,'GET',{limit:'1'});
      check(denied(anonymous),'anonymous_access_not_denied');
    }
    mark('PASS empty disposable accounts and anonymous denial');
    phase='owner_write_and_read';
    // Unique random symbols and exact owner filters; no broad cleanup.
    beganWrites=true;
    await scoped(alice).addHoldings([fixture],'manual');
    await scoped(alice).addWatch(symbol);
    let original=await scoped(alice).read();
    check(original.holdings.length===1&&original.watchlist.length===1&&
      original.holdings[0].symbol===symbol&&Number(original.holdings[0].quantity)===7.125&&
      Number(original.holdings[0].avgPrice)===1234.5678&&original.watchlist[0].symbol===symbol,'owner_roundtrip_failed');
    mark('PASS owner CRUD read-back and decimal precision');
    phase='direct_data_api_isolation';
    for (const table of ['es_holdings','es_watchlist']) {
      const target=filter(alice.subject,symbol);
      check(hidden(await direct(bob,table,'GET',target)),'cross_owner_read');
      check(hidden(await direct(bob,table,'DELETE',target)),'cross_owner_delete');
      check(hidden(await direct(bob,table,'PATCH',target,table==='es_holdings'?{quantity:'99'}:{symbol:otherSymbol})),'cross_owner_update');
      const illegal={user_id:alice.subject,mode:'live',exchange:'NSE',symbol:otherSymbol,slot:2,
        ...(table==='es_holdings'?{quantity:'1',avg_price:'1',source:'manual'}:{})};
      check(denied(await direct(bob,table,'POST',{},illegal)),'cross_owner_insert');
      check(denied(await direct(alice,table,'PATCH',target,{user_id:bob.subject})),'owner_reassignment');
    }
    const fresh=await scoped(alice).read();
    check(JSON.stringify(fresh)===JSON.stringify(original),'owner_records_changed');
    const isolated=await scoped(bob).read();
    check(isolated.holdings.length===0&&isolated.watchlist.length===0,'other_account_not_empty');
    mark('PASS direct Data API A/B read, write, delete and owner reassignment denial');
    phase='revision_and_relogin';
    const before=original.holdings[0];
    const updated={...fixture,quantity:'8'};
    await scoped(alice).updateHolding(updated,before.revision);
    let staleRejected=false;
    try { await scoped(alice).updateHolding(fixture,before.revision); }
    catch(error){staleRejected=error.code==='conflict';}
    check(staleRejected,'stale_write_not_rejected');
    check(!(await provider.logout(alice.token))?.error,'logout_failed');
    alice.revoked=true;
    const again=await login(users[0]);
    check(again.subject===alice.subject,'relogin_identity_changed');
    alice=again;
    original=await scoped(alice).read();
    check(original.holdings.length===1&&original.holdings[0].symbol===symbol&&original.holdings[0].quantity==='8'&&
      original.watchlist.length===1&&original.watchlist[0].symbol===symbol,'relogin_persistence_failed');
    mark('PASS revision conflict and persistence after fresh password login');
    phase='fixture_delete_restore';
    await scoped(alice).removeHolding(symbol,original.holdings[0].revision);
    await scoped(alice).removeWatch(symbol,original.watchlist[0].revision);
    const empty=await scoped(alice).read();
    check(empty.holdings.length===0&&empty.watchlist.length===0,'owner_delete_failed');
    await scoped(alice).addHoldings([updated],'manual');
    await scoped(alice).addWatch(symbol);
    const restored=await scoped(alice).read();
    check(restored.holdings.length===1&&restored.holdings[0].quantity==='8'&&
      Number(restored.holdings[0].avgPrice)===1234.5678&&restored.watchlist.length===1,'fixture_restore_failed');
    mark('PASS fixture delete and value restore (not disaster recovery)');
  } catch { failure=phase; }
  finally {
    if(beganWrites) {
      // Even if a broken policy allowed reassignment, attempt removal only
      // of these exact random test symbols, in the two disposable accounts.
      for(const session of [alice,bob]) {
        for(const table of ['es_holdings','es_watchlist']) {
          for(const value of [symbol,otherSymbol]) {
            try {
              const result=await direct(session,table,'DELETE',filter(session.subject,value));
              if(result.status!==200||!Array.isArray(result.rows)) cleanupFailed=true;
            } catch {cleanupFailed=true;}
          }
        }
        try {
          const remaining=await scoped(session).read();
          if(remaining.holdings.length||remaining.watchlist.length) cleanupFailed=true;
        } catch {cleanupFailed=true;}
      }
      mark(cleanupFailed?'FAIL fixture cleanup; inspect only disposable accounts':'PASS fixture cleanup');
    }
    for(const session of sessions) {
      if(session.revoked) continue;
      try { if((await provider.logout(session.token))?.error) cleanupFailed=true; }
      catch {cleanupFailed=true;}
    }
  }
  return { passed:!failure&&!cleanupFailed, failure, cleanupFailed };
}
module.exports={readConfig,runAcceptance};
