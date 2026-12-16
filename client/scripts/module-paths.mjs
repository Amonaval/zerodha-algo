import { readdirSync } from 'node:fs';
import { join } from 'node:path';

// Extensionless imports can resolve to the wrong sibling on a case-insensitive FS.
export function conflictingModulePaths(paths){
  const groups=new Map();
  for(const path of paths){
    const normalized=path.replace(/\\/g,'/');
    if(!/\.(?:[cm]?[jt]s|[jt]sx)$/i.test(normalized))continue;
    const key=normalized.replace(/\.(?:[cm]?[jt]s|[jt]sx)$/i,'').toLowerCase();
    const group=groups.get(key)||[];
    group.push(normalized);groups.set(key,group);
  }
  return [...groups.values()].filter(group=>group.length>1).map(group=>group.sort());
}
export function assertPortableModules(root){
  const paths=[];
  function walk(relative=''){
    for(const entry of readdirSync(join(root,relative),{withFileTypes:true})){
      const path=relative?relative+'/'+entry.name:entry.name;
      if(entry.isDirectory())walk(path);
      else if(entry.isFile())paths.push(path);
    }
  }
  walk();
  const collisions=conflictingModulePaths(paths);
  if(collisions.length)throw new Error('Ambiguous cross-platform module paths:\n'+collisions.map(group=>group.join(' <-> ')).join('\n'));
}
