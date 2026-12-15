'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { holding, holdings } = require('../workspace/contract');
const { createWorkspaceRepository } = require('../workspace/repository');
const subject = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const token = 'fixture.header.signature';
const rev = '33333333-3333-4333-8333-333333333333';
const row = { user_id: subject, mode: 'live', exchange: 'NSE', symbol: 'INFY', slot: 1, quantity: 7, avg_price: 1234.5, source: 'manual', revision: rev };
const good = { symbol: 'INFY', quantity: '7', avgPrice: '1234.5000' };
const config = { url: 'https://fixture.supabase.co', key: 'sb_publishable_fixture' };
test('holding validation is exact, bounded, duplicate-safe and rejects ownership fields', () => {
  assert.deepEqual(holding(good), good);
  for (const value of [0, '0', '1e3', '-1', '0.00001', '100000001', 'NaN', ' 7', '07']) assert.throws(() => holding({ ...good, quantity: value }));
  assert.throws(() => holding({ ...good, user_id: other }));
  assert.throws(() => holdings([good, good]), /duplicate_symbol/);
});
test('repository uses only verified owner filters, user token and approved project; no owner in response', async () => {
  const requests = [];
  const repo = createWorkspaceRepository({ ...config, request: async (url, options) => {
    requests.push({ url: new URL(url), options });
    return new Response(JSON.stringify(url.includes('es_holdings') ? [row] : []), { status: 200 });
  } }).forIdentity({ subject, token });
  assert.deepEqual(await repo.read(), { holdings: [{ symbol: 'INFY', quantity: '7', avgPrice: '1234.5', source: 'manual', revision: rev }], watchlist: [] });
  assert.equal(requests.length, 2);
  for (const { url, options } of requests) {
    assert.equal(url.origin, config.url);
    assert.equal(url.searchParams.get('user_id'), 'eq.' + subject);
    assert.equal(url.searchParams.get('mode'), 'eq.live');
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    assert.equal(options.headers.apikey, config.key);
    assert.equal(options.redirect, 'error');
  }
  assert.throws(() => createWorkspaceRepository({ ...config, key: 'sb_secret_fixture' }));
});
test('unexpected cross-account response, missing revision, and conflict fail closed', async () => {
  for (const bad of [{ ...row, user_id: other }, { ...row, revision: null }]) {
    const repo = createWorkspaceRepository({ ...config, request: async () => new Response(JSON.stringify([bad])) }).forIdentity({ subject, token });
    await assert.rejects(repo.read(), /storage_unavailable/);
  }
  const repo = createWorkspaceRepository({ ...config, request: async () => new Response('sensitive provider error', { status: 409 }) }).forIdentity({ subject, token });
  await assert.rejects(repo.addHoldings([good], 'csv'), /conflict/);
});
test('CSV batch sends one atomic insert, no merge preference; update uses revision filter', async () => {
  const requests = [];
  const repo = createWorkspaceRepository({ ...config, request: async (url, options) => {
    requests.push({ url: new URL(url), options });
    return new Response(JSON.stringify(options.method === 'GET' ? [] : [row]));
  } }).forIdentity({ subject, token });
  await repo.addHoldings([good], 'csv');
  const insert = requests.find(x => x.options.method === 'POST');
  assert.deepEqual(JSON.parse(insert.options.body), [{ user_id: subject, mode: 'live', exchange: 'NSE', symbol: 'INFY', slot: 1, quantity: '7', avg_price: '1234.5000', source: 'csv' }]);
  assert.equal(insert.options.headers.Prefer, 'return=representation');
  await repo.updateHolding(good, rev);
  const patch = requests.find(x => x.options.method === 'PATCH');
  assert.equal(patch.url.searchParams.get('revision'), 'eq.' + rev);
  assert.equal(patch.url.searchParams.get('user_id'), 'eq.' + subject);
  assert.notEqual(JSON.parse(patch.options.body).revision, rev);
});

test('slot allocation skips existing slots and rejects storage responses with invalid slots', async () => {
  const calls=[];
  const repo=createWorkspaceRepository({ ...config, request:async (url,options)=>{
    calls.push(options);
    return new Response(JSON.stringify(options.method==='GET'?[row]:[{...row,symbol:'TCS',slot:2}]));
  }}).forIdentity({subject,token});
  await repo.addHoldings([{symbol:'TCS',quantity:'1',avgPrice:'100'}],'manual');
  assert.equal(JSON.parse(calls[1].body)[0].slot,2);
  const bad=createWorkspaceRepository({...config,request:async()=>new Response(JSON.stringify([{...row,slot:101}]))}).forIdentity({subject,token});
  await assert.rejects(bad.read(),/storage_unavailable/);
});
