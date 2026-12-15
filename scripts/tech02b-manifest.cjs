// Emit only candidate source/lock blobs (no .env, data, or profile paths).
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const base='42877ea900a5de5cea474f8e50e96d25da30bf9d';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024});
const paths=git('diff','--cached','--name-only','--no-renames','-z',base,'--','client','scripts/verify-local.sh','backend/tests/verify-local.test.js','Dockerfile').split('\0').filter(Boolean);
const existing=new Set(git('ls-tree','-r',base,'--','client').split('\n').map(l=>l.split('\t')[0]?.split(' ')[2]).filter(Boolean));
for(const path of paths){
  if(!fs.existsSync(path)){console.log('MIGRATION_DELETE '+JSON.stringify({path}));continue;}
  const sha=git('hash-object',path).trim();
  const mode=git('ls-files','-s','--',path).split(' ')[0];
  if(existing.has(sha)){console.log('MIGRATION_COPY '+JSON.stringify({path,sha,mode}));continue;}
  const content=fs.readFileSync(path,'utf8');
  const size=8000;
  for(let i=0;i<content.length||i===0;i+=size)console.log('MIGRATION_FILE '+JSON.stringify({path,sha,mode,offset:i,length:content.length,content:content.slice(i,i+size)}));
}
console.log('MIGRATION_COUNT '+paths.length);
