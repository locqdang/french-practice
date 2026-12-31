import assert from 'node:assert/strict';
import test from 'node:test';
import {spawn,execFile} from 'node:child_process';
import {once} from 'node:events';
import {promisify} from 'node:util';
import {createServer} from 'node:net';
import {randomUUID,randomBytes} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import type {AddressInfo} from 'node:net';
import {openStore} from '../src/store.ts';
import {passwordHash} from '../src/auth.ts';
const exec=promisify(execFile);
const uri=process.env.TEST_MONGODB_URI;
if(!uri) throw new Error('TEST_MONGODB_URI required');
test('production entrypoint and repeated CLI import',async()=>{
 const db=`french_practice_test_${randomUUID().slice(0,8)}`;
 const store=await openStore(uri,db);
 const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');
 const port=(probe.address() as AddressInfo).port;
 await new Promise<void>(r=>probe.close(()=>r()));
 const origin=`http://127.0.0.1:${port}`;
 const password=randomBytes(18).toString('hex');
 const env={...process.env,MONGODB_URI:uri,MONGODB_DB:db,APP_USERNAME:'runtime-check',APP_PASSWORD_HASH:await passwordHash(password),PORT:String(port),APP_ORIGIN:origin};
 let server:ReturnType<typeof spawn>|undefined;
 try{
  const run=()=>exec(process.execPath,['src/manage.ts','import','content/starter-drills.fr.json'],{env});
  assert.deepEqual(JSON.parse((await run()).stdout),{created:12,updated:0,unchanged:0});
  assert.deepEqual(JSON.parse((await run()).stdout),{created:0,updated:0,unchanged:12});
  for(const pack of ['starter-blank.fr.json','starter-conjugation.fr.json']){
   const load=()=>exec(process.execPath,['src/manage.ts','import','content/'+pack],{env});
   assert.deepEqual(JSON.parse((await load()).stdout),{created:6,updated:0,unchanged:0});
   assert.deepEqual(JSON.parse((await load()).stdout),{created:0,updated:0,unchanged:6});
  }
  assert.equal(await store.drills.countDocuments(),24);
  assert.equal(await store.attempts.countDocuments(),0);
  server=spawn(process.execPath,['src/server.ts'],{env,stdio:'ignore'});
  let page:Response|undefined;
  for(let i=0;i<25&&!page&&server.exitCode===null;i++){
   try{page=await fetch(origin);}catch{await wait(80);}
  }
  assert.equal(page?.status,200); assert.match(await page!.text(),/Atelier de français/);
  const config=await (await fetch(origin+'/api/session')).json();assert.deepEqual(config,{authenticated:false});
  const login=await fetch(origin+'/api/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({username:'runtime-check',password})});
  assert.equal(login.status,200);
  const cookie=login.headers.getSetCookie()[0].split(';')[0];
  const queue=await (await fetch(origin+'/api/queue',{headers:{cookie}})).json() as {items:unknown[]};assert.equal(queue.items.length,6);
  const filtered=await (await fetch(origin+'/api/queue?type=conjugation',{headers:{cookie}})).json() as {items:{type:string}[]};
  assert.equal(filtered.items.length,6);assert(filtered.items.every(item=>item.type==='conjugation'));
  assert.equal((await fetch(origin+'/content/starter-drills.fr.json')).status,404);
 }finally{
  if(server&&server.exitCode===null){server.kill();await once(server,'exit');}
  await store.db.dropDatabase();await store.client.close();
 }
});
