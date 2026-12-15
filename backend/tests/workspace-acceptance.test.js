'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readConfig,runAcceptance}=require('../workspace/acceptance');
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
const env={HOSTED_AUTH_URL:'https://fixture.supabase.co',HOSTED_AUTH_PUBLISHABLE_KEY:'sb_publishable_fixture',
  HOSTED_AUTH_REGISTRATION_CLOSED_ACK:'true',ES_ACCEPTANCE_DEV_PROJECT:'fixture',ES_ACCEPTANCE_DISPOSABLE_ACCOUNTS_ACK:'true',
  ES_ACCEPTANCE_A_EMAIL:'a@example.invalid',ES_ACCEPTANCE_A_PASSWORD:'secret-a',
  ES_ACCEPTANCE_B_EMAIL:'b@example.invalid',ES_ACCEPTANCE_B_PASSWORD:'secret-b'};
function fake({leak=false,nonempty=false}={}) {
  const rows={es_holdings:[],es_watchlist:[]},calls=[];
  let seq=0;
  const json=(value,status=200)=>new Response(JSON.stringify(value),{status});
  const denied=()=>json({},403);
  const tokenA='a.fixture.token',tokenB='b.fixture.token';
  const id=opts=>opts.headers.Authorization==='Bearer '+tokenA?A:opts.headers.Authorization==='Bearer '+tokenB?B:null;
  const rev=()=> '33333333-3333-4333-8333-'+String(++seq).padStart(12,'0');
  if(nonempty)rows.es_holdings.push({user_id:A,mode:'live',exchange:'NSE',symbol:'INFY',slot:1,quantity:1,avg_price:10,source:'manual',revision:rev()});
  const request=async(url,opts)=>{
    const u=new URL(url),body=opts.body?JSON.parse(opts.body):undefined;
    calls.push({path:u.pathname,method:opts.method});
    if(u.pathname==='/auth/v1/token')return json({access_token:body.email===env.ES_ACCEPTANCE_A_EMAIL?tokenA:tokenB});
    if(u.pathname==='/auth/v1/user')return json({id:id(opts),role:'authenticated',is_anonymous:false,email:'fixture@example.invalid',email_confirmed_at:'2026-12-15T00:00:00Z'});
    if(u.pathname==='/auth/v1/logout')return new Response(null,{status:204});
    const table=u.pathname.split('/').at(-1),subject=id(opts);
    assert.ok(Object.hasOwn(rows,table));
    if(!subject)return denied();
    const matches=row=>(leak||row.user_id===subject)&&[...u.searchParams].every(([k,v])=>!v.startsWith('eq.')||String(row[k])===v.slice(3));
    if(opts.method==='GET')return json(rows[table].filter(matches));
    if(opts.method==='POST'){
      const values=Array.isArray(body)?body:[body];
      if(values.some(x=>x.user_id!==subject))return denied();
      const added=values.map(x=>({...x,revision:rev()}));rows[table].push(...added);return json(added,201);
    }
    if(opts.method==='PATCH'){
      if(body.user_id&&body.user_id!==subject)return denied();
      const selected=rows[table].filter(matches);
      for(const row of selected)Object.assign(row,body);
      return json(selected);
    }
    if(opts.method==='DELETE'){
      const selected=rows[table].filter(matches);rows[table]=rows[table].filter(x=>!selected.includes(x));return json(selected);
    }
    assert.fail('unexpected method');
  };
  return {rows,calls,request};
}
const run=(f,mark=()=>{})=>runAcceptance({env,request:f.request,mark,random:()=> 'ABCDEF123456'});
test('configuration requires exact project and two separate disposable accounts',()=>{
  assert.equal(readConfig(env).users.length,2);
  for(const override of [{ES_ACCEPTANCE_DEV_PROJECT:'other'},{ES_ACCEPTANCE_DISPOSABLE_ACCOUNTS_ACK:'false'},
    {HOSTED_AUTH_PUBLISHABLE_KEY:'sb_secret_no'},{ES_ACCEPTANCE_B_EMAIL:env.ES_ACCEPTANCE_A_EMAIL}])assert.throws(()=>readConfig({...env,...override}));
});
test('acceptance exercises real adapter contract with synthetic network and exact cleanup',async()=>{
  const f=fake(),lines=[];
  assert.deepEqual(await run(f,l=>lines.push(l)),{passed:true,failure:null,cleanupFailed:false});
  assert.equal(f.rows.es_holdings.length,0);assert.equal(f.rows.es_watchlist.length,0);
  assert.ok(lines.some(x=>x.includes('direct Data API')));
  for(const secret of [env.ES_ACCEPTANCE_A_EMAIL,env.ES_ACCEPTANCE_A_PASSWORD,A])assert.ok(!lines.join(' ').includes(secret));
});
test('nonempty accounts refuse writes; broken RLS fails acceptance and cleans only fixture',async()=>{
  const existing=fake({nonempty:true});
  const result=await run(existing);
  assert.equal(result.failure,'empty_disposable_accounts');
  assert.equal(existing.rows.es_holdings.length,1);
  assert.ok(!existing.calls.some(x=>x.path.startsWith('/rest/')&&x.method!=='GET'));
  const leak=fake({leak:true});
  const unsafe=await run(leak);
  assert.equal(unsafe.passed,false);assert.equal(unsafe.failure,'direct_data_api_isolation');
  assert.equal(leak.rows.es_holdings.length,0);assert.equal(leak.rows.es_watchlist.length,0);
});
