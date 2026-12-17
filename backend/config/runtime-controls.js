'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {createAccessRegistry}=require('./access-registry');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FLAGS=Object.freeze(['dailyResearch','scheduledRefresh','requestedResearch','diagnostics','guestAccess','namedSignup','personalBroker','samplePlayground','memberBroker']);
const root=path.resolve(__dirname,'../..');
let active=null;
function fail(code,status){return Object.assign(Error(code),{code,status});}
function createRuntimeControls({env=process.env,file=path.join(root,'data','admin-controls.json')}={}){
  const owner=env.EQUITYSAAR_ADMIN_UUID?.toLowerCase();
  if(env.NODE_ENV==='production'||!UUID.test(owner||''))return null;
  const defaults={dailyResearch:true,scheduledRefresh:true,requestedResearch:true,diagnostics:env.MARKET_DATA_AUDIT==='true',
    guestAccess:true,namedSignup:true,personalBroker:true,samplePlayground:true,memberBroker:false};
  const validFlags=value=>value&&Object.keys(value).length===FLAGS.length&&FLAGS.every(key=>typeof value[key]==='boolean');
  let state={revision:randomUUID(),flags:defaults},corrupt=false;
  try{
    const stored=JSON.parse(fs.readFileSync(file,'utf8'));
    if(stored.flags&&!Object.hasOwn(stored.flags,'memberBroker'))stored.flags.memberBroker=false;
    if(!UUID.test(stored.revision||'')||!validFlags(stored.flags))throw Error('Invalid control file');
    state={revision:stored.revision,flags:{...stored.flags}};
  }catch(error){if(error.code!=='ENOENT')corrupt=true;}
  function canRead(subject){return typeof subject==='string'&&subject.toLowerCase()===owner;}
  function check(subject){if(!canRead(subject))throw fail('admin_forbidden',403);if(corrupt)throw fail('admin_unavailable',503);}
  function status(){
    return {personalYahooApproved:env.LOCAL_DAILY_PERSONAL_ACK==='true',sharedYahooApproved:env.SHARED_DAILY_APPROVED_ACK==='true',
      personalBrokerConfigured:env.HOSTED_KITE_PERSONAL_ENABLED==='true'&&env.HOSTED_KITE_PERSONAL_USE_ACK==='true'&&
       !!env.HOSTED_KITE_API_KEY&&!!env.HOSTED_KITE_API_SECRET&&!!env.HOSTED_KITE_OWNER_UUID&&!!env.HOSTED_KITE_CLIENT_ID,
      hostedAuthConfigured:env.HOSTED_AUTH_ENABLED==='true'&&!!env.HOSTED_AUTH_URL&&!!env.HOSTED_AUTH_PUBLISHABLE_KEY,
      hostedStorageConfigured:env.HOSTED_WORKSPACE_ENABLED==='true'&&env.HOSTED_WORKSPACE_SCHEMA_READY_ACK==='true',
      multiUserBrokerApproved:env.HOSTED_KITE_MULTI_USER_APPROVAL_ACK==='true'};
  }
  function read(subject){check(subject);return {revision:state.revision,flags:{...state.flags},bootstrap:status(),refreshWindows:['08:30','16:30'],timezone:'Asia/Kolkata'};}
  function update(subject,body){
    check(subject);
    if(!body||Object.keys(body).length!==2||!validFlags(body.flags))throw fail('invalid_input',400);
    if(body.revision!==state.revision)throw fail('conflict',409);
    const next={revision:randomUUID(),flags:{...body.flags}};
    fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
    fs.writeFileSync(file+'.tmp',JSON.stringify(next,null,2),{mode:0o600});
    fs.renameSync(file+'.tmp',file);
    state=next;
    return read(subject);
  }
  const access=createAccessRegistry({file:path.join(path.dirname(file),'admin-access.json'),canRead,env,
    profileTaken:name=>fs.existsSync(path.join(root,'profiles',name,'config.json')),
    profileExists:name=>fs.existsSync(path.join(root,'profiles',name,'auth.json'))});
  return Object.freeze({canRead,read,update,access,enabled:key=>!corrupt&&state.flags[key]===true});
}
function initRuntimeControls(env=process.env){active=createRuntimeControls({env});return active;}
function enabled(key,fallback=true){return active?active.enabled(key):fallback;}
function getRuntimeControls(){return active;}
module.exports={createRuntimeControls,initRuntimeControls,getRuntimeControls,enabled};
