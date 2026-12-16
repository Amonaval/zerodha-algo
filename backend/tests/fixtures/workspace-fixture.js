'use strict';
// Synthetic isolated repository, never imported by the real account entry.
const { randomUUID } = require('node:crypto');
const { fail, MAX_HOLDINGS, MAX_WATCHLIST } = require('../../workspace/contract');
const users = [
  { id: '11111111-1111-4111-8111-111111111111', email: 'alice@example.invalid', token: 'alice.fixture.token' },
  { id: '22222222-2222-4222-8222-222222222222', email: 'bob@example.invalid', token: 'bob.fixture.token' },
  ...['carol','dave','eve'].map((name,i)=>({id:String(i+3).repeat(8)+'-3333-4333-8333-333333333333',email:name+'@example.invalid',token:name+'.fixture.token'})),
];
function createWorkspaceFixture() {
  const state = new Map();
  const rejected = new Set();
  const personal=new Map();
  const imports=new Map();
  const provider = {
    password: true, email: false, google: false,
    signInPassword: async (email,password) => {
      const user = users.find(u => u.email === email);
      return user && password === 'fixture-password'
        ? { data: { access_token: user.token, expires_in: 3600 } } : { error: { status: 401 } };
    },
    getUser: async token => {
      const u = users.find(user => user.token === token);
      return u && !rejected.has(token) ? { data: { user: { id: u.id, email: u.email, role: 'authenticated',
        is_anonymous: false, email_confirmed_at: '2026-12-15T00:00:00Z' } } } : { error: { status: 401 } };
    },
    logout: async () => ({ data: null }),
  };
  const repository = { forIdentity({ subject, token }) {
    if (!users.some(u => u.id === subject && u.token === token)) throw fail('authentication_required', 401);
    if (!state.has(subject)) state.set(subject, { holdings: [], watchlist: [] });
    const data = state.get(subject);
    if(!personal.has(subject))personal.set(subject,{profile:null,paper:[],virtual:[],rules:[]});
    const saved=personal.get(subject);
    const match = (list,symbol,revision) => {
      const index = list.findIndex(x => x.symbol === symbol && x.revision === revision);
      if (index < 0) throw fail('conflict',409);
      return index;
    };
    return {
      read: async () => structuredClone(data),
      importGuest:async(payload,digest,confirm)=>{
        if(imports.has(subject))return imports.get(subject)===digest?'already_imported':'conflict';
        if(data.holdings.length||data.watchlist.length||saved.profile||saved.paper.length||saved.virtual.length||saved.rules.length)return 'conflict';
        if(!confirm)return 'ready';
        const copy=row=>({...structuredClone(row),revision:randomUUID()});
        data.holdings=payload.holdings.map(row=>({...copy(row),source:'manual'}));
        data.watchlist=payload.watchlist.map(copy);
        saved.profile=payload.preferences?copy(payload.preferences):null;
        saved.paper=payload.paper.map(copy);
        saved.virtual=payload.virtual.map(copy);
        saved.rules=(payload.rules||[]).map(copy);
        imports.set(subject,digest);
        return 'imported';
      },
      readRules:async()=>structuredClone(saved.rules),
      saveRule:async(value,old)=>{
        const index=saved.rules.findIndex(row=>row.id===value.id);
        if(old===null){
          if(index!==-1)throw fail('conflict',409);
          if(saved.rules.filter(row=>row.kind===value.kind).length>=20)throw fail('capacity',409);
          saved.rules.push({...value,revision:randomUUID()});
        }else{
          if(index===-1||saved.rules[index].revision!==old||saved.rules[index].kind!==value.kind)throw fail('conflict',409);
          saved.rules[index]={...value,revision:randomUUID()};
        }
      },
      removeRule:async(id,old)=>{const index=saved.rules.findIndex(row=>row.id===id&&row.revision===old);if(index===-1)throw fail('conflict',409);saved.rules.splice(index,1);},
      readVirtual:async()=>structuredClone(saved.virtual),
      saveVirtual:async(value,old)=>{const index=saved.virtual.findIndex(row=>row.id===value.id);if(old===null){if(index!==-1)throw fail('conflict',409);if(saved.virtual.length>=10)throw fail('capacity',409);saved.virtual.push({...value,revision:randomUUID()});}else{if(index===-1||saved.virtual[index].revision!==old)throw fail('conflict',409);saved.virtual[index]={...value,revision:randomUUID()};}},
      removeVirtual:async(id,old)=>{const index=saved.virtual.findIndex(row=>row.id===id&&row.revision===old);if(index===-1)throw fail('conflict',409);saved.virtual.splice(index,1);},
      readPreferences:async()=>structuredClone(saved.profile),
      savePreferences:async(value,old)=>{if((saved.profile?.revision??null)!==old)throw fail('conflict',409);saved.profile={...value,revision:randomUUID()};},
      readPaper:async()=>structuredClone(saved.paper),
      openPaper:async value=>{if(saved.paper.length>=100)throw fail('capacity',409);if(saved.paper.some(row=>row.id===value.id))throw fail('conflict',409);saved.paper.push({...value,revision:randomUUID(),openedAt:new Date().toISOString(),closedAt:null,exitPrice:null});},
      closePaper:async value=>{const row=saved.paper.find(row=>row.id===value.id&&row.revision===value.revision&&row.closedAt===null);if(!row)throw fail('conflict',409);Object.assign(row,{exitPrice:value.exitPrice,closedAt:new Date().toISOString(),revision:randomUUID()});},
      readHoldings: async () => structuredClone(data.holdings),
      readWatchlist: async () => structuredClone(data.watchlist),
      addHoldings: async (rows,source) => {
        if (data.holdings.length + rows.length > MAX_HOLDINGS) throw fail('capacity',409);
        if (rows.some(row => data.holdings.some(x => x.symbol === row.symbol))) throw fail('conflict',409);
        data.holdings.push(...rows.map(row => ({ ...row, source, revision: randomUUID() })));
      },
      updateHolding: async (row,revision) => {
        const index = match(data.holdings,row.symbol,revision);
        data.holdings[index] = { ...row, source:'manual', revision: randomUUID() };
      },
      removeHolding: async (symbol,revision) => { data.holdings.splice(match(data.holdings,symbol,revision),1); },
      addWatch: async symbol => {
        if (data.watchlist.length >= MAX_WATCHLIST) throw fail('capacity',409);
        if (data.watchlist.some(x => x.symbol === symbol)) throw fail('conflict',409);
        data.watchlist.push({ symbol,revision:randomUUID() });
      },
      removeWatch: async (symbol,revision) => { data.watchlist.splice(match(data.watchlist,symbol,revision),1); },
    };
  } };
  return { provider, repository, rejected, users };
}
module.exports = { createWorkspaceFixture };
