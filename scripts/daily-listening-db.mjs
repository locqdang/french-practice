import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {parseFile,listeningFamilies} from './src/domain.ts';
import {openStore} from './src/store.ts';
const [mode,day]=process.argv.slice(2);
assert(['validate','insert'].includes(mode)&&/^\d{4}-\d{2}-\d{2}$/.test(day));
const prefix=`daily-${day}-`;
const drills=parseFile(JSON.parse(readFileSync(`listening-media/.daily/${day}.json`,'utf8')));
assert.equal(drills.length,8);
assert.equal(drills.reduce((sum,d)=>sum+(d.type==='listening'?d.questions.length:0),0),12);
assert.deepEqual(drills.map(d=>d.type==='listening'?d.family:'').sort(),[...listeningFamilies.options].sort());
for(const d of drills){
 assert(d.type==='listening'&&d.id===prefix+d.family&&d.audio===d.id+'.mp3');
 const images=d.questions.flatMap(q=>q.choices.flatMap(c=>c.image?[c.image]:[]));
 assert(images.every(name=>name.startsWith(prefix)));
 if(mode==='insert')for(const name of [d.audio,...images]){const st=statSync(`listening-media/${name}`);assert(st.isFile()&&st.size>0);}
}
if(mode==='validate'){console.log('8 familles, 12 questions validées');process.exit(0);}
const store=await openStore(process.env.MONGODB_URI,process.env.MONGODB_DB??'french_practice');
try{
 const ids=drills.map(d=>d.id);
 const filter={_id:{$in:ids}};
 const before=await store.drills.find(filter).toArray();
 for(const row of before)assert(isDeepStrictEqual(row.drill,drills.find(d=>d.id===row._id)),'Daily ID collision');
 const now=new Date();
 await store.drills.bulkWrite(drills.map(drill=>({updateOne:{filter:{_id:drill.id},update:{$setOnInsert:{drill,hidden:false,revision:1,createdAt:now,updatedAt:now}},upsert:true}})));
 const after=await store.drills.find(filter).toArray();
 assert.equal(after.length,8);
 assert(after.every(row=>isDeepStrictEqual(row.drill,drills.find(d=>d.id===row._id))));
 console.log(JSON.stringify({date:day,created:after.length-before.length,existing:before.length,visible:after.filter(r=>!r.hidden).length,questions:12}));
}finally{await store.client.close();}
