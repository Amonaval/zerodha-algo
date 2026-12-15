import assert from 'node:assert/strict';
import { createServer as httpServer } from 'node:http';
import { createServer as viteServer } from 'vite';
import { Server } from 'socket.io';
import { io } from 'socket.io-client';
const backend=httpServer(async (req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(req.url.startsWith('/health'))return res.end(JSON.stringify({healthy:true}));
  let body='';
  for await(const chunk of req) body+=chunk;
  if(req.url.startsWith('/api/fixture'))return res.end(JSON.stringify({path:req.url,body,method:req.method,header:req.headers['x-fixture']}));
  res.statusCode=404;res.end(JSON.stringify({error:'not_found'}));
});
const sockets=new Server(backend,{transports:['websocket']});
sockets.on('connection',socket=>socket.emit('fixture:ready','ok'));
let vite,client;
try {
  await new Promise((resolve,reject)=>{backend.once('error',reject);backend.listen(5000,'127.0.0.1',resolve);});
  vite=await viteServer({configFile:new URL('../vite.config.mjs',import.meta.url).pathname,server:{open:false}});
  await vite.listen();
  const origin='http://127.0.0.1:3000';
  assert.deepEqual(await(await fetch(origin+'/health')).json(),{healthy:true});
  const result=await fetch(origin+'/api/fixture?a=1',{method:'POST',headers:{'x-fixture':'value'},body:'fixture'});
  assert.deepEqual(await result.json(),{path:'/api/fixture?a=1',body:'fixture',method:'POST',header:'value'});
  for(const path of ['/api','/api/missing']){
    const r=await fetch(origin+path);assert.equal(r.status,404);assert.equal((await r.json()).error,'not_found');
  }
  client=io(origin,{transports:['websocket'],reconnection:false,timeout:5000,autoConnect:false});
  await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('Socket fixture timeout')),7000);
    client.once('connect_error',e=>{clearTimeout(timer);reject(e);});
    client.once('fixture:ready',value=>{clearTimeout(timer);try{assert.equal(value,'ok');resolve();}catch(e){reject(e);}});
    client.connect();
  });
  console.log('Isolated Vite API/health/WebSocket proxy fixture passed');
} finally {
  client?.disconnect();
  await vite?.close();
  await new Promise(resolve=>sockets.close(resolve));
}
