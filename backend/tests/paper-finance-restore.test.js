const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { backupProfiles } = require('../utils/profile-backup');

function isolated(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'equitysaar-ledger-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['backend/services', 'backend/utils', 'backend/config', 'profiles/a', 'profiles/b'])
    fs.mkdirSync(path.join(root, dir), { recursive: true });
  for (const file of ['services/paper-portfolio.service.js', 'utils/profile-paths.js', 'utils/serial-queue.js', 'config/sector-mapping.js'])
    fs.copyFileSync(path.join(__dirname, '..', file), path.join(root, 'backend', file));
  const put = (file, value) => fs.writeFileSync(path.join(root, file), value);
  put('backend/config/kite.config.js', 'let demo=true; exports.isDemoMode=()=>demo; exports.setDemoModeOverride=v=>demo=v;');
  put('backend/services/snapshot.service.js', 'module.exports={ensureSymbol:async()=>{},refresh:async()=>{},getLatest:()=>({generatedAt:"fixture",symbols:{TEST:{price:110}}})};');
  for (const profile of ['a', 'b']) {
    put('profiles/'+profile+'/config.json', JSON.stringify({trading:{capital:1000}}));
    put('profiles/'+profile+'/trades.json', '[]');
    put('profiles/'+profile+'/trades.demo.json', '[]');
  }
  return { root, service: require(path.join(root, 'backend/services/paper-portfolio.service.js')),
    mode: require(path.join(root, 'backend/config/kite.config.js')) };
}

test('paper ledger: confirmed writes, marks, settlement, edits, deletion and cash reconciliation', async t => {
  const { service } = isolated(t);
  const entry = await service.open('a', {symbol:'TEST', qty:4, price:101.25});
  let p = await service.portfolio('a');
  assert.equal(p.cash,595); assert.equal(p.invested,405);
  assert.equal(p.unrealizedPnl,35); assert.equal(p.totalValue,1035);
  await assert.rejects(service.edit('a',entry._id,{qty:100}), /cash/i);
  assert.equal((await service.portfolio('a')).cash,595);
  const closed = await service.close('a',entry._id,{exitPrice:104.75});
  assert.equal(closed.pnl,14);
  p = await service.portfolio('a');
  assert.equal(p.cash,1014); assert.equal(p.realizedPnl,14); assert.equal(p.positions.length,0);
  await assert.rejects(service.close('a',entry._id,{exitPrice:120}), /already closed/i);
  const edited=await service.edit('a',entry._id,{qty:5,exitPrice:99.25});
  assert.equal(edited.pnl,-10);
  assert.equal((await service.portfolio('a')).totalValue,990);
  await service.remove('a',entry._id);
  assert.equal((await service.portfolio('a')).cash,1000);
});

test('paper ledger: concurrent spend, separate profile and sequential mode isolation', async t => {
  const { service, mode } = isolated(t);
  const results=await Promise.allSettled([service.open('a',{symbol:'TEST',qty:6,price:100}),service.open('a',{symbol:'TEST',qty:6,price:100})]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(results.filter(r=>r.status==='rejected').length,1);
  assert.equal((await service.portfolio('a')).cash,400);
  assert.equal((await service.portfolio('b')).cash,1000);
  const id=results.find(r=>r.status==='fulfilled').value._id;
  await assert.rejects(service.remove('b',id), /not found/i);
  mode.setDemoModeOverride(false);
  assert.equal((await service.portfolio('a')).cash,1000);
  await service.open('a',{symbol:'TEST',qty:1,price:100});
  mode.setDemoModeOverride(true);
  assert.equal((await service.portfolio('a')).cash,400);
});

function inventory(dir) {
  const result = {};
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const full=path.join(dir,entry.name);
    if (entry.isDirectory()) result[entry.name]=inventory(full);
    else if (entry.isFile()) result[entry.name]=fs.readFileSync(full).toString('base64');
    else throw new Error('Unexpected fixture file type');
  }
  return result;
}

test('actual daily profile backup can restore fixture bytes and finance totals into an empty directory', async t => {
  const { root, service }=isolated(t);
  await service.open('a',{symbol:'TEST',qty:4,price:101.25});
  const original=await service.portfolio('a');
  const profiles=path.join(root,'profiles');
  const backups=path.join(root,'backups');
  const backup=backupProfiles(profiles,backups,new Date('2026-12-15T00:00:00Z'));
  const expected=inventory(profiles);
  assert.deepEqual(inventory(backup),expected);
  assert.throws(()=>backupProfiles(profiles,backups,new Date('2026-12-15T00:00:00Z')),/already exists/);
  const restore=path.join(root,'restored-profiles');
  fs.cpSync(backup,restore,{recursive:true,errorOnExist:true,force:false});
  assert.deepEqual(inventory(restore),expected);
  // Only disposable fixture directories are moved; production restore is deliberately not provided.
  fs.renameSync(profiles,path.join(root,'original-profiles'));
  fs.renameSync(restore,profiles);
  assert.deepEqual(await service.portfolio('a'),original);
  assert.deepEqual(inventory(profiles),expected);
});

test('profile backup retains seven completed dates and leaves unrelated paths alone', t=>{
  const { root }=isolated(t);
  const profiles=path.join(root,'profiles'), backups=path.join(root,'backups');
  fs.mkdirSync(backups); fs.mkdirSync(path.join(backups,'manual'));
  for(let day=1;day<=8;day++) backupProfiles(profiles,backups,new Date(Date.UTC(2026,11,day)));
  assert.equal(fs.existsSync(path.join(backups,'2026-12-01')),false);
  assert.equal(fs.readdirSync(backups).filter(n=>/^\d{4}-/.test(n)).length,7);
  assert.equal(fs.existsSync(path.join(backups,'manual')),true);
  assert.throws(()=>backupProfiles(profiles,path.join(profiles,'nested')),/disjoint/);
});
