'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { createHostedAuthApp } = require('../hosted-auth/app');
const { createWorkspaceFixture } = require('./fixtures/workspace-fixture');
async function setup(t, brokerPreview = null, adminPreview = null, marketPreview = null) {
  const fixture = createWorkspaceFixture();
  const server = createServer();
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  server.on('request',createHostedAuthApp({ origin, provider:fixture.provider, workspaceRepository:fixture.repository, brokerPreview, adminPreview, marketPreview }));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const call = (path, identity, body, extra={}, redirect='follow') => fetch(origin + path,{
    redirect,
    method:body===undefined?'GET':'POST', headers:{ ...(identity ? { cookie:identity.cookie,'x-workspace-session':identity.view } : {}),
      ...(body===undefined?{}:{ origin,'content-type':'application/json' }), ...extra },
    ...(body===undefined?{}:{body:JSON.stringify(body)}),
  });
  async function login(email) {
    const res = await call('/api/account/password',null,{ email,password:'fixture-password' });
    assert.equal(res.status,200);
    const result = await res.json();
    assert.equal(result.storageReady,true);
    return { view:result.workspaceSession,cookie:res.headers.getSetCookie().find(x=>x.startsWith('es_account_session=')).split(';')[0] };
  }
  return { ...fixture, call, login };
}
const base='/api/account/workspace';
const holding={symbol:'INFY',quantity:'7',avgPrice:'1234.50'};
test('two users cannot read, overwrite or delete the other account, even with known revision',async t=>{
  const f=await setup(t);
  const a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  assert.notEqual(a.view,b.view);
  assert.equal((await f.call(base,null)).status,401);
  assert.equal((await f.call(base,a)).headers.get('cache-control'),'no-store');
  assert.equal((await f.call(base+'/holdings/add',a,holding)).status,200);
  assert.equal((await f.call(base+'/watchlist/add',a,{symbol:'INFY'})).status,200);
  const data=await (await f.call(base,a)).json();
  assert.equal(data.holdings.length,1);
  assert.equal(data.watchlist.length,1);
  assert.deepEqual(await (await f.call(base,b)).json(),{holdings:[],watchlist:[],brokerStatus:{available:false,synthetic:false,state:'approval_required',reason:'personal_disabled'}});
  const rev=data.holdings[0].revision;
  assert.equal((await f.call(base+'/holdings/update',b,{...holding,quantity:'99',revision:rev})).status,409);
  assert.equal((await f.call(base+'/holdings/remove',b,{symbol:'INFY',revision:rev})).status,409);
  assert.equal((await f.call(base+'/watchlist/remove',b,{symbol:'INFY',revision:data.watchlist[0].revision})).status,409);
  assert.equal((await f.call(base+'/holdings/add',b,{...holding,user_id:f.users[0].id})).status,400);
  assert.equal((await f.call(base+'?user_id='+f.users[0].id,b)).status,400);
  assert.equal((await f.call(base,b,undefined,{'x-user-id':f.users[0].id})).status,400);
  assert.equal((await f.call(base+'/holdings/add',b,holding,{origin:'https://evil.invalid'})).status,403);
  assert.equal((await f.call(base,b,undefined,{'x-profile':'legacy'})).status,401);
  assert.equal((await f.call(base,b,undefined,{authorization:'Bearer alice.fixture.token'})).status,401);
  assert.equal((await f.call(base,{...b,view:a.view})).status,409);
  assert.deepEqual(await (await f.call(base,a)).json(),data);
  assert.equal((await f.call(base+'/holdings/update',a,{...holding,quantity:'8',revision:rev})).status,200);
  assert.equal((await f.call(base+'/holdings/remove',a,{symbol:'INFY',revision:rev})).status,409);
  assert.equal((await f.call('/api/portfolio',a)).status,404);
  assert.equal((await f.call('/socket.io/',a)).status,404);
});
test('signout, provider rejection and stale session binding prevent access',async t=>{
  const f=await setup(t), a=await f.login(f.users[0].email);
  assert.equal((await f.call(base+'/holdings/add',a,holding)).status,200);
  const restore=await (await f.call('/api/account/session',a)).json();
  assert.equal(restore.workspaceSession,a.view);
  assert.equal((await f.call('/api/account/sign-out',a,{})).status,200);
  assert.equal((await f.call(base,a)).status,401);
  const again=await f.login(f.users[0].email);
  assert.notEqual(again.view,a.view);
  assert.equal((await f.call(base,{...again,view:a.view})).status,409);
  assert.equal((await (await f.call(base,again)).json()).holdings.length,1);
  f.rejected.add(f.users[0].token);
  assert.equal((await f.call(base,again)).status,401);
  assert.equal((await f.call(base,again)).status,401);
});

test('CSV preview is read-only, confirmation binds source, rejects replay and preserves other users',async t=>{
  const f=await setup(t), a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const csv='symbol,quantity,avgPrice\nINFY,7,1234.5000\nTCS,2,100';
  const p=await (await f.call(base+'/holdings/preview',a,{csv})).json();
  assert.equal(p.canImport,true);
  assert.equal((await (await f.call(base,a)).json()).holdings.length,0);
  assert.equal((await f.call(base+'/holdings/import',a,{csv:csv+'\nWIPRO,1,1',digest:p.digest})).status,409);
  const done=await f.call(base+'/holdings/import',a,{csv,digest:p.digest});
  assert.deepEqual(await done.json(),{saved:true,imported:2});
  assert.equal((await f.call(base+'/holdings/import',a,{csv,digest:p.digest})).status,409);
  const rows=(await (await f.call(base,a)).json()).holdings;
  assert.equal(rows.length,2); assert.equal(rows[0].avgPrice,'1234.5000'); assert.equal(rows[0].source,'csv');
  assert.deepEqual(await (await f.call(base,b)).json(),{holdings:[],watchlist:[],brokerStatus:{available:false,synthetic:false,state:'approval_required',reason:'personal_disabled'}});
});

test('personal broker status is included in authenticated workspace without any Kite request',async t=>{
  const {createPersonalBroker}=require('../broker-preview/personal');
  const broker=createPersonalBroker({owner:'11111111-1111-4111-8111-111111111111',brokerUserId:'AB1234',
    adapter:{loginUrl(){assert.fail('no broker request for status');}}});
  const f=await setup(t,broker),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const statusA={available:true,synthetic:false,state:'disconnected'};
  const statusB={available:false,synthetic:false,state:'approval_required',reason:'owner_not_enabled'};
  assert.deepEqual((await (await f.call(base,a)).json()).brokerStatus,statusA);
  assert.deepEqual(await (await f.call(base+'/broker/status',a)).json(),statusA);
  assert.deepEqual((await (await f.call(base,b)).json()).brokerStatus,statusB);
  assert.equal((await f.call(base+'/broker/start',b,{})).status,403);
  assert.equal((await f.call(base+'/broker/status',null)).status,401);
  assert.equal((await f.call(base+'/broker/status',{...b,view:a.view})).status,409);
});
test('broker status failure does not block manual holdings',async t=>{
  const f=await setup(t,{status(){throw Error('private details');}}),a=await f.login(f.users[0].email);
  const res=await f.call(base,a);
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{holdings:[],watchlist:[],brokerStatus:{available:false,synthetic:false,state:'unavailable',reason:'status_unavailable'}});
});

test('personal Kite HTTP callback accepts actual login shape and gives sanitized errors',async t=>{
  const {createPersonalBroker}=require('../broker-preview/personal');
  let exchanges=0;
  const broker=createPersonalBroker({owner:'11111111-1111-4111-8111-111111111111',brokerUserId:'AB1234',
    adapter:{loginUrl:state=>'https://kite.zerodha.com/connect/login?state='+state,
      exchange:async()=>{exchanges++;return {brokerUserId:'AB1234',accessToken:'private_token'};}}});
  const f=await setup(t,broker),a=await f.login(f.users[0].email);
  const start=await (await f.call(base+'/broker/start',a,{})).json();
  const state=new URL(start.redirect).searchParams.get('state');
  const callback='/account/broker-preview/callback?'+new URLSearchParams({state,action:'login',type:'login',status:'success',request_token:'fixture'});
  const bad=await f.call(callback+'&unexpected=private',a,undefined,{},'manual');
  assert.equal(bad.status,303);
  assert.equal(bad.headers.get('location'),'/account?broker=parameters_invalid');
  assert.equal(exchanges,0);
  const ok=await f.call(callback,a,undefined,{},'manual');
  assert.equal(ok.status,303);
  assert.equal(ok.headers.get('location'),'/account');
  assert.equal(exchanges,1);
  const replay=await f.call(callback,a,undefined,{},'manual');
  assert.equal(replay.headers.get('location'),'/account?broker=intent_expired');
  assert.equal(exchanges,1);
});

test('admin preview is explicitly injected, subject-bound, read-only and excludes private data',async t=>{
  const {createAdminFixture}=require('./fixtures/admin-fixture');
  const f=await setup(t,null,createAdminFixture());
  const a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const endpoint='/api/account/admin';
  assert.equal((await f.call(endpoint,null)).status,401);
  assert.equal((await f.call(base+'/holdings/add',b,holding)).status,200);
  assert.equal((await (await f.call(base,a)).json()).adminAccess,true);
  assert.equal((await (await f.call(base,b)).json()).adminAccess,undefined);
  const response=await f.call(endpoint,a);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'no-store');
  const result=await response.json();
  assert.deepEqual(result,{synthetic:true,users:[{label:'Alice demo',role:'admin'},{label:'Bob demo',role:'member'}],counts:{members:2,admins:1},policy:{registration:'closed',broker:'approval_required',invitations:'unavailable'},usage:'unavailable'});
  assert.equal((await f.call(endpoint,b)).status,403);
  assert.equal((await f.call(endpoint,{...b,view:a.view})).status,409);
  assert.equal((await f.call(endpoint+'?role=admin',b)).status,400);
  assert.equal((await f.call(endpoint,b,undefined,{'x-role':'admin'})).status,400);
  assert.equal((await f.call(endpoint,a,{})).status,404);
  assert.equal((await f.call('/api/account/sign-out',a,{})).status,200);
  assert.equal((await f.call(endpoint,a)).status,401);
});
test('admin endpoint is absent unless explicitly injected',async t=>{
  const f=await setup(t),a=await f.login(f.users[0].email);
  assert.equal((await f.call('/api/account/admin',a)).status,404);
});

test('shared observations project only the verified workspace universe; never fetch private data from another user',async t=>{
  const {createMarketFixture}=require('./fixtures/market-fixture');
  const f=await setup(t,null,null,createMarketFixture()),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  await f.call(base+'/holdings/add',a,holding);
  await f.call(base+'/watchlist/add',b,{symbol:'TCS'});
  const alice=await (await f.call(base,a)).json(),bob=await (await f.call(base,b)).json();
  assert.deepEqual(alice.market.stocks.map(row=>row.symbol),['INFY']);
  assert.deepEqual(bob.market.stocks.map(row=>row.symbol),['TCS']);
  assert.equal(alice.market.synthetic,true);
  assert.equal((await f.call(base+'?symbol=INFY',b)).status,400);
});

test('preferences and manual paper trades persist by verified subject, not view or supplied owner',async t=>{
  const f=await setup(t),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const profile={displayName:'Family',riskLevel:'MODERATE',capital:'10000'};
  const entry={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',symbol:'INFY',quantity:'3',entryPrice:'100.25'};
  assert.equal((await f.call(base+'/preferences/save',a,{profile,revision:null})).status,200);
  assert.equal((await f.call(base+'/preferences/save',a,{profile,revision:null})).status,409);
  assert.deepEqual(await (await f.call(base+'/preferences',b)).json(),{profile:null});
  assert.equal((await f.call(base+'/paper/open',a,{...entry,user_id:f.users[1].id})).status,400);
  assert.equal((await f.call(base+'/paper/open',a,entry)).status,200);
  assert.equal((await f.call(base+'/paper/open',a,entry)).status,409);
  const row=(await (await f.call(base+'/paper',a)).json()).rows[0];
  const close={id:row.id,revision:row.revision,exitPrice:'110.25'};
  assert.equal((await f.call(base+'/paper/close',b,close)).status,409);
  assert.deepEqual(await (await f.call(base+'/paper',b)).json(),{rows:[]});
  assert.equal((await f.call(base+'/paper/close',a,close)).status,200);
  assert.equal((await f.call(base+'/paper/close',a,close)).status,409);
  await f.call('/api/account/sign-out',a,{});
  const again=await f.login(f.users[0].email);
  assert.equal((await (await f.call(base+'/preferences',again)).json()).profile.displayName,'Family');
  assert.equal((await (await f.call(base+'/paper',again)).json()).rows[0].exitPrice,'110.25');
});

test('named virtual portfolios and manual observations isolate owners and require revision',async t=>{
  const f=await setup(t),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const portfolio={id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',name:'Learning',positions:[{symbol:'INFY',quantity:'3',avgPrice:'100.25'}],observations:[{date:'2026-12-15',value:'320.25'}]};
  const save={portfolio,revision:null};
  assert.equal((await f.call(base+'/virtual/save',a,save)).status,200);
  assert.equal((await f.call(base+'/virtual/save',a,save)).status,409);
  const row=(await (await f.call(base+'/virtual',a)).json()).rows[0];
  assert.deepEqual(await (await f.call(base+'/virtual',b)).json(),{rows:[]});
  assert.equal((await f.call(base+'/virtual/save',b,{portfolio,revision:row.revision})).status,409);
  assert.equal((await f.call(base+'/virtual/remove',b,{id:row.id,revision:row.revision})).status,409);
  assert.equal((await f.call(base+'/virtual/save',a,{portfolio:{...portfolio,observations:[{date:'2026-02-30',value:'1'}]},revision:row.revision})).status,400);
  assert.equal((await f.call(base+'/virtual/save',a,{portfolio:{...portfolio,positions:[...portfolio.positions,...portfolio.positions]},revision:row.revision})).status,400);
  assert.equal((await f.call(base+'/virtual/save',a,{portfolio:{...portfolio,name:'Updated'},revision:row.revision})).status,200);
  assert.equal((await f.call(base+'/virtual/remove',a,{id:row.id,revision:row.revision})).status,409);
  const current=(await (await f.call(base+'/virtual',a)).json()).rows[0];
  assert.equal(current.name,'Updated');
  assert.equal((await f.call(base+'/virtual/remove',a,{id:row.id,revision:current.revision})).status,200);
});

test('guest transfer previews, binds confirmation to session, preserves dates and is idempotent',async t=>{
  const f=await setup(t),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const backup={version:4,rules:[
    {id,kind:'alert',name:'Review',symbol:'INFY',exchange:'NSE',condition:'price_above',threshold:'99',enabled:true},
    {id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',kind:'strategy',name:'Draft',symbol:'INFY',exchange:'NSE',condition:'price_above',threshold:'100',quantity:'2.0000',stopLoss:'2',takeProfit:'5'}
  ],name:'Browser A',watchlist:[{symbol:'INFY'}],holdings:[holding],
    preferences:{displayName:'Browser A',riskLevel:'MODERATE',capital:'10000'},
    paper:[{id,symbol:'INFY',quantity:'2',entryPrice:'100.25',exitPrice:'110',openedAt:'2026-12-01T00:00:00.000Z',closedAt:'2026-12-02T00:00:00.000Z'}],
    virtual:[{id,name:'Learning',positions:[holding],observations:[{date:'2026-12-15',value:'9000'}]}]};
  const url=base+'/guest-import/';
  const preview=await (await f.call(url+'preview',a,{backup})).json();
  assert.equal(preview.state,'ready');
  assert.equal(preview.summary.acquisitionCost,'8641.50000000');
  assert.equal((await (await f.call(base,a)).json()).holdings.length,0);
  assert.equal((await f.call(url+'confirm',b,{backup,digest:preview.digest})).status,409);
  assert.equal((await f.call(url+'confirm',a,{backup:{...backup,name:'Changed'},digest:preview.digest})).status,409);
  assert.equal((await f.call(url+'preview',a,{backup:{...backup,user_id:f.users[1].id}})).status,400);
  assert.equal((await f.call(url+'preview',a,{backup:{...backup,paper:[{...backup.paper[0],closedAt:'bad'}]}})).status,400);
  assert.equal((await (await f.call(url+'confirm',a,{backup,digest:preview.digest})).json()).state,'imported');
  assert.equal((await (await f.call(url+'confirm',a,{backup,digest:preview.digest})).json()).state,'already_imported');
  assert.equal((await (await f.call(base,a)).json()).holdings.length,1);
  const again=await f.login(f.users[0].email);
  const restored=(await (await f.call(base+'/rules',again)).json()).rows;
  assert.deepEqual(restored.map(({revision,...rule})=>rule),backup.rules);
  assert.deepEqual((await (await f.call(base+'/rules',b)).json()).rows,[]);
  const paper=await (await f.call(base+'/paper',again)).json();
  const {revision:_,...record}=paper.rows[0];
  assert.deepEqual(record,backup.paper[0]);
  assert.equal((await (await f.call(base+'/virtual',a)).json()).rows.length,1);
  assert.equal((await (await f.call(base,b)).json()).holdings.length,0);
  assert.equal((await f.call(base+'/holdings/add',b,holding)).status,200);
  assert.equal((await (await f.call(url+'preview',b,{backup})).json()).state,'conflict');
  assert.equal((await (await f.call(base,b)).json()).holdings.length,1);
});

test('saved rule definitions are revision-bound and isolated, with no execution controls',async t=>{
  const f=await setup(t),a=await f.login(f.users[0].email),b=await f.login(f.users[1].email);
  const rule={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',kind:'alert',name:'Price review',symbol:'INFY',exchange:'NSE',condition:'price_above',threshold:'1200',enabled:true};
  const url=base+'/rules';
  assert.equal((await f.call(url+'/save',a,{rule,revision:null})).status,200);
  assert.equal((await f.call(url+'/save',a,{rule,revision:null})).status,409);
  const row=(await (await f.call(url,a)).json()).rows[0];
  assert.deepEqual(await (await f.call(url,b)).json(),{rows:[]});
  assert.equal((await f.call(url+'/remove',b,{id:row.id,revision:row.revision})).status,409);
  assert.equal((await f.call(url+'/save',a,{rule:{...rule,threshold:'-1'},revision:row.revision})).status,400);
  assert.equal((await f.call(url+'/save',a,{rule:{...rule,autoTrade:true},revision:row.revision})).status,400);
  assert.equal((await f.call(url+'/save',a,{rule:{...rule,enabled:false},revision:row.revision})).status,200);
  assert.equal((await f.call(url+'/remove',a,{id:row.id,revision:row.revision})).status,409);
  const current=(await (await f.call(url,a)).json()).rows[0];
  assert.equal(current.enabled,false);
  assert.equal((await f.call(url+'/remove',a,{id:row.id,revision:current.revision})).status,200);
  assert.deepEqual(await (await f.call(url,a)).json(),{rows:[]});
  const strategy={id:rule.id,kind:'strategy',name:'Learning rule',symbol:'INFY',exchange:'NSE',condition:'rsi_below',threshold:'30',quantity:'2',stopLoss:'2',takeProfit:'5'};
  assert.equal((await f.call(url+'/save',a,{rule:strategy,revision:null})).status,200);
  assert.equal((await f.call(url+'/save',a,{rule:{...strategy,id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',threshold:'101'},revision:null})).status,400);
});
