// Pilot usage report: node scripts/usage-summary.js [exchange-session-dates.json]
// Without a verified session calendar, weekday dates are explicitly provisional.
const fs=require('fs'),path=require('path');
const dir=path.join(__dirname,'../profiles');
const day=ts=>new Date(Date.parse(ts)+19800000).toISOString().slice(0,10);
const today=day(new Date().toISOString());
const excludes=new Set([process.env.OWNER_PROFILE,...(process.env.PILOT_EXCLUDE_PROFILES||'').split(',')].filter(Boolean));
const calendar=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):null;
if(calendar&&(!Array.isArray(calendar)||calendar.some(d=>!/^\d{4}-\d{2}-\d{2}$/.test(d))))throw Error('Expected JSON array of exchange session dates');
const weekdaySessions=(first,last)=>{const out=[];for(let d=new Date(first+'T00:00:00Z');d.toISOString().slice(0,10)<=last;d.setUTCDate(d.getUTCDate()+1))if(d.getUTCDay()>0&&d.getUTCDay()<6)out.push(d.toISOString().slice(0,10));return out;};
const rows=[];
for(const name of fs.existsSync(dir)?fs.readdirSync(dir):[]){
 if(name.startsWith('guest-')||excludes.has(name))continue;
 const file=path.join(dir,name,'usage.jsonl');if(!fs.existsSync(file))continue;
 const ev=fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>{try{return JSON.parse(l);}catch(_){return null;}}).filter(e=>e&&Number.isFinite(Date.parse(e.ts))).sort((a,b)=>Date.parse(a.ts)-Date.parse(b.ts));
 const joined=ev.find(e=>e.event==='signed_up');if(!joined)continue;
 const first=day(joined.ts),sessions=(calendar?[...new Set(calendar)].sort():weekdaySessions(first,today)).filter(d=>d>=first&&d<today);
 const reviews=ev.filter(e=>e.event==='today_reviewed'&&Number(e.meta?.evaluated)>0);
 const days=new Set(reviews.map(e=>day(e.ts)));
 const activated=ev.some(e=>e.event==='watchlist_ready')&&reviews.length>0;
 const useful=ev.filter(e=>e.event==='attention_useful_yes').length,notUseful=ev.filter(e=>e.event==='attention_useful_no').length;
 const missed=ev.filter(e=>e.event==='would_have_noticed_no').length,noticed=ev.filter(e=>e.event==='would_have_noticed_yes').length;
 rows.push({name,first,completedSessions:sessions.length,activated,reviewDays:days.size,week2:sessions.length>=10?sessions.slice(5,10).some(d=>days.has(d)):null,week4:sessions.length>=20?sessions.slice(15,20).some(d=>days.has(d)):null,useful,notUseful,missed,noticed,coverage:reviews.length?reviews.filter(e=>e.meta?.complete===true).length+'/'+reviews.length:'—'});
}
console.table(rows);
const rate=k=>{const mature=rows.filter(r=>r[k]!==null);return mature.filter(r=>r[k]).length+'/'+mature.length;};
const sum=k=>rows.reduce((n,r)=>n+r[k],0);
console.log('Calendar:',calendar?'provided exchange sessions':'PROVISIONAL weekdays; excludes no exchange holidays');
console.log('Activated:',rate('activated'),'Week 2:',rate('week2'),'Week 4:',rate('week4'));
console.log('Useful votes:',sum('useful')+'/'+(sum('useful')+sum('notUseful')),'Would otherwise miss:',sum('missed')+'/'+(sum('missed')+sum('noticed')));
console.log('Activation proxy requires a watchlist-ready event and explicit review; sample holdings and genuine investment intent must be checked during pilot interviews. No claims about historical cohorts before instrumentation.');
