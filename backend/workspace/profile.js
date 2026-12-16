'use strict';
const fs = require('node:fs');
const {randomUUID} = require('node:crypto');
const {profileFile} = require('../utils/profile-paths');
const {captureDataMode,assertDataMode} = require('../utils/data-mode');
const {SerialQueue} = require('../utils/serial-queue');
const {mountPersonalRoutes} = require('./routes');
const {fail} = require('./contract');
const paper = require('../services/paper-portfolio.service');
const auth = require('../middleware/profile-auth');
const queue = new SerialQueue();

// Holdings, watchlists and trades keep their existing authoritative files.
// Only the new preferences, baskets and definitions share a private file.
function personalRepository(saved, owner) {
  function put(rows, value, revision, limit) {
    const index = rows.findIndex(row=>row.id===value.id);
    if(revision===null){
      if(index!==-1)throw fail('conflict',409);
      if(rows.filter(row=>row.kind===value.kind).length>=limit)throw fail('capacity',409);
      rows.push({...value,revision:randomUUID()});
    }else{
      if(index<0||rows[index].revision!==revision||rows[index].kind!==value.kind)throw fail('conflict',409);
      rows[index]={...value,revision:randomUUID()};
    }
  }
  function remove(rows,id,revision) {
    const index=rows.findIndex(row=>row.id===id&&row.revision===revision);
    if(index<0)throw fail('conflict',409);
    rows.splice(index,1);
  }
  return {
    readRules:()=>saved.rules,
    saveRule:(value,old)=>put(saved.rules,value,old,20),
    removeRule:(id,old)=>remove(saved.rules,id,old),
    readVirtual:()=>saved.virtual,
    saveVirtual:(value,old)=>put(saved.virtual,value,old,10),
    removeVirtual:(id,old)=>remove(saved.virtual,id,old),
    readPreferences:()=>saved.profile,
    savePreferences(value,old){
      if((saved.profile?.revision??null)!==old)throw fail('conflict',409);
      saved.profile={...value,revision:randomUUID()};
    },
    readPaper:()=>paper.readPaper(owner),
    openPaper:value=>paper.savePaper(owner,value,false),
    closePaper:value=>paper.savePaper(owner,value,true),
  };
}

function mountProfileWorkspace(app) {
  const route=method=>(path,action)=>app[method]('/api/workspace'+path,async(req,res)=>{
    res.set('Cache-Control','no-store');
    const owner=req.profile;
    if(!owner||!auth.verify(owner,req.get('x-profile-token')))return res.status(401).json({code:'authentication_required'});
    const mode=captureDataMode();
    if(req.query.mode!==(mode.demo?'demo':'live'))return res.status(409).json({code:'mode_changed'});
    const file=profileFile(owner,'workspace');
    try{
      await queue.run(file,async()=>{
        assertDataMode(mode);
        const saved=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{profile:null,rules:[],virtual:[]};
        if(!Array.isArray(saved.rules)||!Array.isArray(saved.virtual)||!Object.hasOwn(saved,'profile'))throw Error();
        const result=await action(personalRepository(saved,owner),req.body?.change);
        assertDataMode(mode);
        if(method==='post'&&!path.startsWith('/paper/')){
          fs.writeFileSync(file+'.tmp',JSON.stringify(saved),{mode:0o600});
          fs.renameSync(file+'.tmp',file);
        }
        res.json(result);
      });
    }catch(error){
      res.status(error.status||500).json({code:error.status?error.code||'conflict':'workspace_unavailable'});
    }
  });
  mountPersonalRoutes(route('get'),route('post'));
}
module.exports={mountProfileWorkspace};
