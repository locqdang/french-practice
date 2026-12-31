import {readFile,stat} from 'node:fs/promises';
import {passwordHash} from './auth.ts';
import {parseFile} from './domain.ts';
import {openStore} from './store.ts';
try{
 const [op,path]=process.argv.slice(2);
 if(op==='hash'){
  if(process.stdin.isTTY){console.error('Pass the password silently on stdin, as documented in the README.');process.exitCode=1;}
  else{
   let value='';for await(const chunk of process.stdin){value+=String(chunk);if(value.length>258)throw new Error();}
   value=value.replace(/\r?\n$/,'');if(value.length<12||value.length>256)throw new Error();
   console.log(await passwordHash(value));
  }
 }else if(op==='import' && path && process.env.MONGODB_URI){
  const content=parseFile(JSON.parse(await readFile(path,'utf8')));
  for(const drill of content){
   if(drill.type!=='listening')continue;
   const assets=[drill.audio,...drill.questions.flatMap(q=>q.choices.flatMap(c=>c.image?[c.image]:[]))];
   for(const name of assets){
    const asset=await stat(new URL('../listening-media/'+name,import.meta.url));
    if(!asset.isFile()||!asset.size)throw new Error('Missing listening asset');
   }
  }
  const store=await openStore(process.env.MONGODB_URI,process.env.MONGODB_DB??'french_practice');
  try{console.log(JSON.stringify(await store.importDrills(content)));}finally{await store.client.close();}
 }else throw new Error();
}catch{
 console.error('Operation failed. Check command arguments, input format and application configuration. No secrets or learner text were logged.');process.exitCode=1;
}
