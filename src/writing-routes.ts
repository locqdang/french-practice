import {randomUUID} from 'node:crypto';
import {Router} from 'express';
import {z} from 'zod';
import type {Store} from './store.ts';
import {pairedEstimate,parseWritingSubmission,verifyFeedback,WritingFailure,writingRubric,writingTopics} from './writing.ts';
import type {WritingGrader} from './writing.ts';
import {presentMock,presentVersion,writingCollections,writingMeta} from './writing-history.ts';
import type {WritingVersion,WritingMock} from './writing-history.ts';

export function writingRoutes(store:Store,grader:WritingGrader|undefined,now:()=>Date){
 const routes=Router(),{versions,mocks}=writingCollections(store.db);
 let active=false;
 routes.get('/',(_req,res)=>{res.json({available:!!grader,topics:writingTopics});});
 routes.get('/history',async(req,res)=>{
  const parsed=z.coerce.number().int().min(0).max(5000).safeParse(req.query.page??0);
  if(!parsed.success){res.status(400).json({error:'Page invalide.'});return;}
  const page=parsed.data, perPage=20;
  const projection={draft:0,'feedback.task':0,'feedback.strength':0,'feedback.organization':0,'feedback.development':0,'feedback.language':0,'feedback.style':0,'feedback.priorities':0};
  const [rows,attempted,firstCount,revisionCount,categories,trendA,trendB,pairs,recentRows]=await Promise.all([
   versions.find({}).project<WritingVersion>({topic:1,threadId:1,version:1,at:1,rubric:1,'feedback.practiceMark':1}).sort({at:-1,_id:-1}).skip(page*perPage).limit(perPage+1).toArray(),
   versions.distinct('topic.id'),versions.countDocuments({version:1}),versions.countDocuments({version:{$gt:1}}),
   versions.aggregate<{category:string;count:number}>([{$match:{version:1}},{$unwind:'$feedback.corrections'},{$group:{_id:'$feedback.corrections.category',count:{$sum:1}}},{$project:{_id:0,category:'$_id',count:1}},{$sort:{count:-1,category:1}}]).toArray(),
   versions.find({version:1,'topic.section':'A'}).project<WritingVersion>(projection).sort({at:-1,_id:-1}).limit(6).toArray(),
   versions.find({version:1,'topic.section':'B'}).project<WritingVersion>(projection).sort({at:-1,_id:-1}).limit(6).toArray(),
   mocks.find().sort({at:-1,_id:-1}).limit(20).toArray(),
   versions.find({'feedback.corrections.0':{$exists:true}}).project<WritingVersion>(projection).sort({at:-1,_id:-1}).limit(8).toArray(),
  ]);
  const recent=recentRows.flatMap(v=>v.feedback.corrections.map(({category,quote,replacement})=>({id:v._id,threadId:v.threadId,version:v.version,category,quote,replacement}))).slice(0,8);
  res.json({items:rows.slice(0,perPage).map(writingMeta),attempted,page,more:rows.length>perPage,firstCount,revisionCount,categories,trend:[...trendA,...trendB].map(writingMeta),mocks:pairs.map(presentMock),recent});
 });
 routes.get('/threads/:id',async(req,res)=>{
  const id=z.uuid().safeParse(req.params.id);
  if(!id.success){res.status(400).json({error:'Brouillon invalide.'});return;}
  const rows=await versions.find({threadId:id.data}).sort({version:1}).toArray();
  if(!rows.length){res.status(404).json({error:'Brouillon introuvable.'});return;}
  res.json({versions:rows.map(presentVersion)});
 });
 routes.post('/correct',async(req,res)=>{
  const input=parseWritingSubmission(req.body);
  if(!input){res.status(400).json({error:'Choisis un sujet et saisis un texte de 6 000 caractères maximum.'});return;}
  const conflict=()=>res.status(409).json({error:'Cette version a changé. Ouvre la dernière version dans l’historique.'});
  const previous=await versions.findOne({_id:input.requestId});
  if(previous){
   if(previous.topic.id!==input.topicId||previous.draft!==input.draft||(input.threadId?(previous.threadId!==input.threadId||previous.version!==input.baseVersion!+1):previous.version!==1)){conflict();return;}
   res.json({record:presentVersion(previous)});return;
  }
  if(!grader){res.status(503).json({error:'La correction Codex n’est pas configurée.'});return;}
  if(active){res.status(429).json({error:'Une correction est déjà en cours. Réessaie après sa fin.'});return;}
  active=true;
  try{
   let topic=writingTopics.find(t=>t.id===input.topicId)!;
   const threadId=input.threadId??randomUUID(),version=(input.baseVersion??0)+1;
   if(input.threadId){
    const head=await versions.findOne({threadId},{sort:{version:-1}});
    if(!head||head.version!==input.baseVersion||head.topic.id!==input.topicId){conflict();return;}
    topic=head.topic;
   }
   const feedback=verifyFeedback(await grader({topicId:topic.id,draft:input.draft,topic}),input.draft);
   const row={_id:input.requestId,threadId,version,topic,draft:input.draft,at:now(),feedback,rubric:writingRubric};
   try{await versions.insertOne(row);}catch(err){if((err as {code?:number}).code===11000){conflict();return;}throw err;}
   res.status(201).json({record:presentVersion(row)});
  }catch(err){
   const status=err instanceof WritingFailure?err.status:502;
   const messages={429:'Une correction est déjà en cours. Réessaie après sa fin.',502:'Impossible de terminer la correction. Ton texte est toujours dans le formulaire.',503:'La correction Codex est indisponible. Vérifie la connexion ChatGPT du serveur.',504:'La correction a pris trop de temps. Tu peux réessayer.'};
   res.status(status).json({error:messages[status]});
  }finally{active=false;}
 });
 routes.post('/mocks',async(req,res)=>{
  const input=z.object({a:z.uuid(),b:z.uuid()}).strict().safeParse(req.body);
  if(!input.success){res.status(400).json({error:'Choisis une version A et une version B.'});return;}
  const {a,b}=input.data;
  const [taskA,taskB]=await Promise.all([versions.findOne({_id:a}),versions.findOne({_id:b})]);
  if(taskA?.topic.section!=='A'||taskB?.topic.section!=='B'||taskA.rubric!==taskB.rubric){res.status(400).json({error:'Choisis deux versions compatibles : une section A et une section B.'});return;}
  const _id=`${a}:${b}`;
  const source=({threadId,version,topic}:WritingVersion)=>({threadId,version,title:topic.title});
  const row:WritingMock={_id,a,b,sourceA:source(taskA),sourceB:source(taskB),...pairedEstimate(taskA.feedback.practiceMark,taskB.feedback.practiceMark),at:now(),rubric:taskA.rubric};
  await mocks.updateOne({_id},{$setOnInsert:row},{upsert:true});
  const saved=await mocks.findOne({_id});
  if(!saved){res.status(500).json({error:'Impossible d’enregistrer le bilan.'});return;}
  res.json({mock:presentMock(saved)});
 });
 return routes;
}
