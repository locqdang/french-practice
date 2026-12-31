import {MongoClient} from 'mongodb';
import {writingCollections} from './writing-history.ts';
import type {Drill,StoredDrill,StoredAttempt} from './domain.ts';
export async function openStore(uri:string,name:string){
 if(!/^french_practice(?:_[a-z0-9_]+)?$/.test(name) || name.length>55) throw new Error('Use a dedicated french_practice database');
 const client=new MongoClient(uri,{serverSelectionTimeoutMS:5000});
 try {
  await client.connect();
  const db=client.db(name);
  const drills=db.collection<StoredDrill>('drills');
  const attempts=db.collection<StoredAttempt>('attempts');
  const sessions=db.collection<{_id:string;expiresAt:Date}>('sessions');
  const {versions}=writingCollections(db);
  await Promise.all([attempts.createIndex({completedAt:-1}),sessions.createIndex({expiresAt:1},{expireAfterSeconds:0}),versions.createIndex({threadId:1,version:1},{unique:true}),versions.createIndex({at:-1,_id:-1})]);
  async function importDrills(items:Drill[]){
   const result={created:0,updated:0,unchanged:0};
   for(const drill of items){
    for(let tryIndex=0;;tryIndex++){
     if(tryIndex===8) throw new Error('Concurrent edits; retry import');
     const now=new Date();
     const previous=await drills.findOne({_id:drill.id});
     if(!previous){
      try{await drills.insertOne({_id:drill.id,drill,revision:1,hidden:false,createdAt:now,updatedAt:now}); result.created++; break;}
      catch(e){if((e as {code?:number}).code===11000) continue; throw e;}
     }
     if(JSON.stringify(previous.drill)===JSON.stringify(drill)){result.unchanged++;break;}
     const change=await drills.updateOne({_id:drill.id,revision:previous.revision},{$set:{drill,updatedAt:now},$inc:{revision:1}});
     if(change.modifiedCount){result.updated++;break;}
    }
   }
   return result;
  }
  const allContent=()=>drills.find().sort({createdAt:1,_id:1}).toArray();
  const history=()=>attempts.find({completedAt:{$exists:true}}).sort({completedAt:-1}).toArray();
  return {client,db,drills,attempts,sessions,importDrills,allContent,history};
 }catch(e){await client.close();throw e;}
}
export type Store=Awaited<ReturnType<typeof openStore>>;
