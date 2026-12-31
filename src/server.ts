import {existsSync} from 'node:fs';
import {createApp} from './app.ts';
import {hashPattern} from './auth.ts';
import {openStore} from './store.ts';
import {connectWriting} from './writing.ts';
const uri=process.env.MONGODB_URI, database=process.env.MONGODB_DB??'french_practice';
const username=process.env.APP_USERNAME, password=process.env.APP_PASSWORD_HASH;
const port=Number(process.env.PORT??4181);
const bind=process.env.APP_BIND??'127.0.0.1';
const origin=process.env.APP_ORIGIN??`http://127.0.0.1:${port}`;
try {
 const url=new URL(origin);
 if(!uri||!username||username.length>80||!password||!hashPattern.test(password)||!Number.isInteger(port)||port<1||port>65535||origin!==url.origin) throw new Error();
 if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(url.hostname))) throw new Error();
 if(!['127.0.0.1','0.0.0.0'].includes(bind)||!existsSync(new URL('../dist/index.html',import.meta.url))) throw new Error();
 const store=await openStore(uri,database);
 const socket=process.env.FRENCH_WRITING_SOCKET;
 const server=createApp(store,{origin,lanOrigin:process.env.APP_LAN_ORIGIN,username,password,writing:socket?connectWriting(socket):undefined}).listen(port,bind,()=>console.log(`French Practice listening on ${bind==='127.0.0.1'?'loopback':'the container interface, on'} port ${port}`));
 server.on('error',async()=>{console.error('French Practice could not listen on the configured port.');await store.client.close();process.exitCode=1;});
 server.requestTimeout=15000;
 const stop=()=>server.close(()=>{void store.client.close();});
 process.once('SIGTERM',stop);process.once('SIGINT',stop);
}catch{
 console.error('French Practice startup failed. Check the build, app origin, account configuration and dedicated MongoDB connection.');process.exitCode=1;
}
