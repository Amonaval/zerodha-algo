'use strict';
const {auditedRequest}=require('../utils/provider-audit');
const { randomUUID } = require('node:crypto');
const { UUID, MAX_HOLDINGS, MAX_WATCHLIST, fail, symbol, decimal, revision } = require('./contract');
const { personalRepository } = require('./personal-repository');
const {rulesRepository}=require('./rules-repository');
const HOLDINGS = 'es_holdings';
const WATCHLIST = 'es_watchlist';
const fields = table => table === HOLDINGS
  ? 'user_id,mode,exchange,symbol,slot,quantity,avg_price,source,revision'
  : 'user_id,mode,exchange,symbol,slot,revision';
function numberString(value) {
  // PostgreSQL numeric is bounded to 9+4 digits; do not use floating arithmetic.
  return decimal(typeof value === 'number' ? String(value) : value);
}
function decode(table, row, subject) {
  try {
    if (row?.user_id !== subject || row.mode !== 'live' || row.exchange !== 'NSE') throw new Error('scope');
    const cap = table === HOLDINGS ? MAX_HOLDINGS : MAX_WATCHLIST;
    if (!Number.isInteger(row.slot) || row.slot < 1 || row.slot > cap) throw new Error('slot');
    const common = { symbol: symbol(row.symbol), revision: revision(row.revision), slot: row.slot };
    if (table === WATCHLIST) return common;
    if (!['manual', 'csv'].includes(row.source)) throw new Error('source');
    return { ...common, quantity: numberString(row.quantity), avgPrice: numberString(row.avg_price), source: row.source };
  } catch { throw fail('storage_unavailable', 503); }
}
// Only an application-wide publishable key and request-scoped user access token.
// Real startup is disabled unless explicit development schema/isolation acknowledgement is supplied.
function createWorkspaceRepository({ url, key, request = fetch } = {}) {
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      typeof key !== 'string' || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) throw new Error('Invalid workspace configuration');
  const send=request;
  request=(address,options)=>auditedRequest('supabase','workspace-'+options.method,()=>send(address,options));
  return Object.freeze({
    forIdentity({ subject, token }) {
      if (typeof subject !== 'string' || !UUID.test(subject) || subject !== subject.toLowerCase() ||
          typeof token !== 'string' || token.length > 8000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw fail('authentication_required', 401);
      const scope = { user_id: 'eq.' + subject, mode: 'eq.live', exchange: 'eq.NSE' };
      const owner = { user_id: subject, mode: 'live', exchange: 'NSE' };
      async function call(table, method, filters, body) {
        const query = new URLSearchParams({ select: fields(table), ...filters });
        let response;
        try {
          response = await request(url + '/rest/v1/' + table + '?' + query, {
            method, redirect: 'error', signal: AbortSignal.timeout(5000),
            headers: { apikey: key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
              Prefer: 'return=representation' },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          });
        } catch { throw fail('storage_unavailable', 503); }
        if (response.status === 409) throw fail('conflict', 409);
        if (response.status === 401 || response.status === 403) throw fail('authentication_required', 401);
        if (!response.ok) throw fail('storage_unavailable', 503);
        let rows;
        try { rows = await response.json(); } catch { throw fail('storage_unavailable', 503); }
        if (!Array.isArray(rows)) throw fail('storage_unavailable', 503);
        return rows.map(row => decode(table, row, subject));
      }
      const list = async (table, cap) => {
        const rows = await call(table, 'GET', { ...scope, order: 'symbol.asc', limit: String(cap + 1) });
        if (rows.length > cap) throw fail('capacity_review_required', 409);
        return rows;
      };
      const freeSlots = (rows, cap, count) => {
        const used = new Set(rows.map(row => row.slot));
        if (used.size !== rows.length) throw fail('storage_unavailable',503);
        const free = [];
        for (let slot = 1; slot <= cap && free.length < count; slot++) if (!used.has(slot)) free.push(slot);
        if (free.length !== count) throw fail('capacity',409);
        return free;
      };
      const publicRow = ({ slot, ...row }) => row;
      const one = async (table, method, filters, body) => {
        const rows = await call(table, method, filters, body);
        if (rows.length !== 1) throw fail('conflict', 409);
        return rows[0];
      };
      return Object.freeze({
        ...personalRepository({url,key,request,subject,token}),
        ...rulesRepository({url,key,request,subject,token}),
        async importGuest(payload,digest,confirm) {
          let response;
          try {
            response=await request(url+'/rest/v1/rpc/es_guest_import',{
              method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
              headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'},
              body:JSON.stringify({p_payload:payload,p_digest:digest,p_confirm:confirm}),
            });
          } catch { throw fail('storage_unavailable',503); }
          if(response.status===409)throw fail('conflict',409);
          if(response.status===401||response.status===403)throw fail('authentication_required',401);
          if(!response.ok)throw fail('storage_unavailable',503);
          let result;
          try { result=await response.json(); } catch { throw fail('storage_unavailable',503); }
          if(!result||!['ready','conflict','already_imported','imported'].includes(result.state))throw fail('storage_unavailable',503);
          if((confirm&&result.state==='ready')||(!confirm&&result.state==='imported'))throw fail('storage_unavailable',503);
          return result.state;
        },
        async readHoldings() { return (await list(HOLDINGS, MAX_HOLDINGS)).map(publicRow); },
        async readWatchlist() { return (await list(WATCHLIST, MAX_WATCHLIST)).map(publicRow); },
        async read() {
          const [holdings, watchlist] = await Promise.all([list(HOLDINGS, MAX_HOLDINGS), list(WATCHLIST, MAX_WATCHLIST)]);
          return { holdings: holdings.map(publicRow), watchlist: watchlist.map(publicRow) };
        },
        async addHoldings(rows, source) {
          const current = await list(HOLDINGS, MAX_HOLDINGS);
          if (current.length + rows.length > MAX_HOLDINGS) throw fail('capacity', 409);
          if (rows.some(row => current.some(old => old.symbol === row.symbol))) throw fail('conflict', 409);
          const slots = freeSlots(current, MAX_HOLDINGS, rows.length);
          const result = await call(HOLDINGS, 'POST', {}, rows.map((row,index) => ({
            ...owner, symbol: row.symbol, slot: slots[index], quantity: row.quantity, avg_price: row.avgPrice, source,
          })));
          if (result.length !== rows.length) throw fail('storage_unavailable', 503);
          return result;
        },
        updateHolding(row, oldRevision) {
          return one(HOLDINGS, 'PATCH', { ...scope, symbol: 'eq.' + row.symbol, revision: 'eq.' + oldRevision },
            { quantity: row.quantity, avg_price: row.avgPrice, revision: randomUUID(), source: 'manual' });
        },
        removeHolding(value, oldRevision) {
          return one(HOLDINGS, 'DELETE', { ...scope, symbol: 'eq.' + value, revision: 'eq.' + oldRevision });
        },
        async addWatch(value) {
          const current = await list(WATCHLIST, MAX_WATCHLIST);
          if (current.length >= MAX_WATCHLIST) throw fail('capacity', 409);
          return one(WATCHLIST, 'POST', {}, { ...owner, symbol: value, slot: freeSlots(current,MAX_WATCHLIST,1)[0] });
        },
        removeWatch(value, oldRevision) {
          return one(WATCHLIST, 'DELETE', { ...scope, symbol: 'eq.' + value, revision: 'eq.' + oldRevision });
        },
      });
    },
  });
}
module.exports = { createWorkspaceRepository };
