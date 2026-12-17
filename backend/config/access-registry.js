'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const NAME=/^[a-z0-9_-]{2,30}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KITE=/^[A-Z0-9]{2,20}$/;
const hash=value=>createHash('sha256').update(value).digest('hex');
const fail=(code,status)=>Object.assign(Error(code),{code,status});
function createAccessRegistry({file,canRead,env=process.env,now=Date.now,profileExists=()=>false,profileTaken=profileExists}){
 let state={invitations:[],grants:[]},corrupt=false;
 const validName=name=>typeof name==='string'&&NAME.test(name)&&!name.startsWith('guest-')&&name!==env.OWNER_PROFILE;
 const validTarget=(kind,target)=>kind==='named'?validName(target):kind==='verified'&&typeof target==='string'&&UUID.test(target)&&target.toLowerCase()!==env.HOSTED_KITE_OWNER_UUID?.toLowerCase()&&target.toLowerCase()!==env.EQUITYSAAR_ADMIN_UUID?.toLowerCase();
 try{
  const saved=JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Array.isArray(saved.invitations)||saved.invitations.length>500||!Array.isArray(saved.grants)||saved.grants.length>500||
     saved.invitations.some(row=>!validName(row.name)||!/^[a-f0-9]{64}$/.test(row.codeHash)||!Number.isFinite(row.expires)||!['pending','used','revoked'].includes(row.state))||
     saved.grants.some(row=>!validTarget(row.kind,row.target)||!KITE.test(row.brokerUserId)))throw Error('Invalid access registry');
  if(new Set(saved.invitations.map(row=>row.name)).size!==saved.invitations.length||
    new Set(saved.grants.map(row=>row.kind+':'+row.target)).size!==saved.grants.length||
    new Set(saved.grants.map(row=>row.brokerUserId)).size!==saved.grants.length)throw Error('Duplicate access registry');
  state=saved;
 }catch(error){if(error.code!=='ENOENT')corrupt=true;}
 function check(subject){if(!canRead(subject))throw fail('admin_forbidden',403);if(corrupt)throw fail('admin_unavailable',503);}
 function persist(next){
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.writeFileSync(file+'.tmp',JSON.stringify(next,null,2),{mode:0o600});
  fs.renameSync(file+'.tmp',file);state=next;
 }
 function read(subject){check(subject);return {invitations:state.invitations.map(({name,expires,state})=>({name,expires,state:state==='pending'&&expires<=now()?'expired':state})),grants:state.grants.map(row=>({...row}))};}
 function action(subject,body){
  check(subject);
  if(!body||typeof body.action!=='string')throw fail('invalid_input',400);
  const next=structuredClone(state);
  if(body.action==='invite'){
   if(Object.keys(body).length!==2||!validName(body.name)||profileTaken(body.name)||next.invitations.length>=500&&!next.invitations.some(row=>row.name===body.name))throw fail('invalid_input',400);
   const old=next.invitations.find(row=>row.name===body.name);
   if(old?.state==='pending'&&old.expires>now())throw fail('conflict',409);
   const code=randomBytes(18).toString('hex');
   next.invitations=next.invitations.filter(row=>row.name!==body.name);
   next.invitations.push({name:body.name,codeHash:hash(code),expires:now()+7*86400000,state:'pending'});
   persist(next);return {...read(subject),issued:{name:body.name,code}};
  }
  if(body.action==='revokeInvite'){
   if(Object.keys(body).length!==2||!validName(body.name))throw fail('invalid_input',400);
   const row=next.invitations.find(row=>row.name===body.name);
   if(!row||row.state!=='pending')throw fail('conflict',409);row.state='revoked';
  }else if(body.action==='grant'){
   if(Object.keys(body).length!==4||!validTarget(body.kind,body.target)||typeof body.brokerUserId!=='string'||!KITE.test(body.brokerUserId)||
     body.brokerUserId===env.HOSTED_KITE_CLIENT_ID||body.kind==='named'&&!profileExists(body.target))throw fail('invalid_input',400);
   const target=body.target.toLowerCase();
   if(next.grants.some(row=>row.brokerUserId===body.brokerUserId&&(row.kind!==body.kind||row.target!==target)))throw fail('conflict',409);
   next.grants=next.grants.filter(row=>row.kind!==body.kind||row.target!==target);
   if(next.grants.length>=500)throw fail('conflict',409);
   next.grants.push({kind:body.kind,target,brokerUserId:body.brokerUserId});
  }else if(body.action==='revokeGrant'){
   if(Object.keys(body).length!==3||!validTarget(body.kind,body.target))throw fail('invalid_input',400);
   next.grants=next.grants.filter(row=>row.kind!==body.kind||row.target!==body.target.toLowerCase());
  }else throw fail('invalid_input',400);
  persist(next);return read(subject);
 }
 function invitation(name,code){
  if(corrupt)return 'invalid';
  const row=state.invitations.find(row=>row.name===name);
  if(!row)return 'none';
  if(row.state!=='pending'||row.expires<=now()||typeof code!=='string'||code.length!==36)return 'invalid';
  return timingSafeEqual(Buffer.from(row.codeHash),Buffer.from(hash(code)))?'valid':'invalid';
 }
 function consume(name,code){
  if(invitation(name,code)!=='valid')throw fail('conflict',409);
  const next=structuredClone(state);next.invitations.find(row=>row.name===name).state='used';persist(next);
 }
 return Object.freeze({read,action,invitation,consume,hasInvites:()=>!corrupt&&state.invitations.some(row=>row.state==='pending'&&row.expires>now()),
  brokerId:(kind,target)=>corrupt?null:state.grants.find(row=>row.kind===kind&&row.target===target)?.brokerUserId||null});
}
module.exports={createAccessRegistry};
