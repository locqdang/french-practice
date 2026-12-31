import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import express from 'express';
import type {ErrorRequestHandler, Request} from 'express';
import {z} from 'zod';
import {hashPattern,hashToken,issueToken,verifyPassword} from './auth.ts';
import {privateHttpOrigin} from './network.ts';
import {drillFormats,formatOf,label,choiceSelections,isChoiceDrill,needsSpot,publicListening,publicReading,progress,schedule,slug,tokensOf,transition} from './domain.ts';
import type {Input, StoredAttempt} from './domain.ts';
import type {Store} from './store.ts';
import {searchDrills,searchTerms} from './search.ts';
import {writingRoutes} from './writing-routes.ts';
import type {WritingGrader} from './writing.ts';
export type Config={origin:string;lanOrigin?:string;username:string;password:string;now?:()=>Date;writing?:WritingGrader};
const cookie='french_practice_session';
const days=30*86400000;
const loginBody=z.object({username:z.string().min(1).max(80),password:z.string().min(1).max(256)}).strict();
const submission=z.intersection(z.object({requestId:z.uuid(),version:z.number().int().min(0).max(4)}),z.union([
 z.object({start:z.number().int().min(0),end:z.number().int().positive()}),z.object({answer:z.string().max(600)}),
]));
const hasKey=(req:Request)=>req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
const keyFor=(r:Request)=>{const token=hasKey(r);return token && /^[\w-]{43}$/.test(token) ? hashToken(token) : undefined;};
export function createApp(store:Store,config:Config){
 const origin=new URL(config.origin);
 if(config.origin!==origin.origin||!['http:','https:'].includes(origin.protocol)||!config.username||!hashPattern.test(config.password)) throw new Error('Invalid app configuration');
 const app=express(); app.disable('x-powered-by');
 const now=config.now??(()=>new Date());
 const allowedOrigins=new Set([origin.origin]);
 if(config.lanOrigin){
  if(!privateHttpOrigin(config.lanOrigin))throw new Error('Invalid optional LAN origin');
  allowedOrigins.add(config.lanOrigin);
 }
 const cookieOptions=(req:Request)=>({httpOnly:true,sameSite:'strict' as const,secure:!!req.get('origin')?.startsWith('https:'),path:'/'});
 let failures=0, windowEnd=0;
 const auth=async(req:Request)=>{const key=keyFor(req);return key?!!await store.sessions.findOne({_id:key,expiresAt:{$gt:now()}}):false;};
 app.use((_req,res,next)=>{
  res.set({'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; media-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
  next();
 });
 const drillJson=express.json({limit:'12kb'}), writingJson=express.json({limit:'40kb'});
 app.use('/api',(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.method==='POST' && (!allowedOrigins.has(req.get('origin')??'') || !req.is('application/json'))){res.status(403).json({error:'Requête non autorisée.'});return;}
  next();
 },(req,res,next)=>(req.path==='/writing/correct'?writingJson:drillJson)(req,res,next));
 app.get('/healthz',async(_req,res)=>{
  try{await store.db.command({ping:1});res.json({ok:true});}catch{res.status(503).json({ok:false});}
 });
 app.get('/api/session',async(req,res)=>{res.json({authenticated:await auth(req)});});
 app.post('/api/login',async(req,res)=>{
  const body=loginBody.safeParse(req.body), time=now().getTime();
  if(time>=windowEnd){failures=0;windowEnd=time+15*60*1000;}
  if(failures>=10){res.status(429).json({error:'Trop de tentatives. Réessaie plus tard.'});return;}
  failures++; // Reserve the attempt before async password verification.
  const allowed=body.success && await verifyPassword(body.data.password,config.password) && body.data.username===config.username;
  if(!allowed){res.status(401).json({error:'Identifiants incorrects.'});return;}
  failures=0;
  const previous=keyFor(req); if(previous) await store.sessions.deleteOne({_id:previous});
  const value=issueToken();
  await store.sessions.insertOne({_id:hashToken(value),expiresAt:new Date(time+days)});
  res.cookie(cookie,value,{...cookieOptions(req),maxAge:days}).json({authenticated:true});
 });
 app.use('/api',async(req,res,next)=>{
  if(!await auth(req)){res.status(401).json({error:'Connecte-toi pour continuer.'});return;}
  next();
 });
 app.post('/api/logout',async(req,res)=>{await store.sessions.deleteOne({_id:keyFor(req)!});res.clearCookie(cookie,cookieOptions(req)).json({authenticated:false});});
 app.use('/api/writing',writingRoutes(store,config.writing,now));
 app.get('/api/topics',async(req,res)=>{
  const type=drillFormats.optional().safeParse(req.query.type);
  if(!type.success){res.status(400).json({error:'Format invalide.'});return;}
  const counts=new Map<string,number>();
  for(const d of await store.allContent()) if(!d.hidden&&(!type.data||formatOf(d.drill)===type.data)) counts.set(d.drill.skill,(counts.get(d.drill.skill)??0)+1);
  res.json({topics:[...counts].map(([skill,count])=>({skill,label:label(skill),count})).sort((a,b)=>a.label.localeCompare(b.label,'fr'))});
 });
 app.get('/api/queue',async(req,res)=>{
  const skill=slug.optional().safeParse(req.query.skill);
  const type=drillFormats.optional().safeParse(req.query.type);
  if(!skill.success||!type.success){res.status(400).json({error:'Thème ou format invalide.'});return;}
  const [content,history]=await Promise.all([store.allContent(),store.history()]);
  res.json({items:schedule(content,history,skill.data,now(),type.data)});
 });
 app.get('/api/drills/search',async(req,res)=>{
  const query=z.string().max(120).safeParse(req.query.q);
  const page=z.string().regex(/^[1-9][0-9]{0,8}$/).optional().safeParse(req.query.page);
  if(!query.success||!page.success){res.status(400).json({error:'Recherche invalide.'});return;}
  const terms=searchTerms(query.data);
  res.json(searchDrills(terms.length?await store.allContent():[],terms,Number(page.data??1)));
 });
 app.post('/api/attempts',async(req,res)=>{
  const data=z.object({drillId:slug}).strict().safeParse(req.body);
  if(!data.success){res.status(400).json({error:'Exercice invalide.'});return;}
  const item=await store.drills.findOne({_id:data.data.drillId,hidden:false});
  if(!item){res.status(404).json({error:'Cet exercice n’est plus disponible.'});return;}
  const {_id,revision,drill}=item;
  const attempt:StoredAttempt={_id:randomUUID(),drillId:_id,revision,drill,createdAt:now(),state:{stage:needsSpot(drill)?'spot':'fix',version:0},events:[]};
  await store.attempts.insertOne(attempt);
  res.status(201).json({id:attempt._id,prompt:drill.prompt,context:drill.context,tokens:needsSpot(drill)?tokensOf(drill.prompt):[],type:formatOf(drill),...(drill.type==='conjugation'?{infinitive:drill.infinitive,tense:drill.tense}:{}),...(drill.type==='listening'?{listening:publicListening(drill)}:{}),...(drill.type==='reading'?{reading:publicReading(drill)}:{}),...attempt.state});
 });
 app.post('/api/attempts/:id/submit',async(req,res)=>{
  const id=z.uuid().safeParse(req.params.id), data=submission.safeParse(req.body);
  if(!id.success||!data.success){res.status(400).json({error:'Réponse invalide.'});return;}
  const value=data.data;
  const input:Input='answer' in value?{answer:value.answer}:{start:value.start,end:value.end};
  const conflict=()=>res.status(409).json({error:'Cet exercice a avancé dans une autre requête. Reprends depuis le menu.'});
  const replay=(a:StoredAttempt)=>{
    const previous=a.events.find(e=>e.requestId===value.requestId);
    if(!previous)return false;
    if(JSON.stringify(previous.input)!==JSON.stringify(input)||previous.result.version!==value.version+1) conflict(); else res.json(previous.result);
    return true;
  };
  const filter={_id:id.data}, attempt=await store.attempts.findOne(filter);
  if(!attempt){res.status(404).json({error:'Exercice introuvable.'});return;}
  if(replay(attempt))return;
  if(attempt.state.version!==value.version||attempt.state.stage==='done'||(('answer' in input)!==(attempt.state.stage==='fix'))){conflict();return;}
  if(isChoiceDrill(attempt.drill)&&(!('answer' in input)||!choiceSelections(attempt.drill,input.answer))){res.status(400).json({error:'Choisis une réponse par question.'});return;}
  if('answer' in input&&!needsSpot(attempt.drill)&&!input.answer.trim()){res.status(400).json({error:'Saisis une réponse.'});return;}
  if('start' in input){
   const tokens=tokensOf(attempt.drill.prompt);
   if(input.start>=input.end||!tokens.some(t=>t.start===input.start)||!tokens.some(t=>t.end===input.end)){res.status(400).json({error:'Sélection invalide.'});return;}
  }
  const at=now(), {event,state}=transition(attempt,input,value.requestId,at);
  const outcome=await store.attempts.updateOne({...filter,'state.version':value.version},{$push:{events:event},$set:{state,...(state.stage==='done'?{completedAt:at}:{})}});
  if(outcome.modifiedCount){res.json(state);return;}
  const updated=await store.attempts.findOne(filter); if(!updated||!replay(updated))conflict();
 });
 app.post('/api/drills/:id/hide',async(req,res)=>{
  const id=slug.safeParse(req.params.id);
  if(!id.success){res.status(400).json({error:'Exercice invalide.'});return;}
  const item=await store.drills.updateOne({_id:id.data},{$set:{hidden:true}});
  if(!item.matchedCount){res.status(404).json({error:'Exercice introuvable.'});return;}
  res.json({ok:true});
 });
 app.get('/api/progress',async(_req,res)=>{
  const [content,history]=await Promise.all([store.allContent(),store.history()]); res.json(progress(history,content));
 });
 app.use('/api',(_req,res)=>{res.status(404).json({error:'Page introuvable.'});});
 app.use('/listening-media',async(req,res)=>{
  res.set('Cache-Control','private, no-store');
  if(!await auth(req)){res.sendStatus(401);return;}
  if(!/^\/[a-z0-9-]+[.](?:mp3|png)$/.test(req.path)){res.sendStatus(404);return;}
  res.sendFile(req.path.slice(1),{root:fileURLToPath(new URL('../listening-media/',import.meta.url)),cacheControl:false});
 });
 app.use(express.static(fileURLToPath(new URL('../dist/',import.meta.url)),{dotfiles:'deny'}));
 const handle:ErrorRequestHandler=(err,_req,res,next)=>{
  if(res.headersSent){next(err);return;}
  const status=[400,413].includes(err.status)?Number(err.status):500;
  if(status===500) console.error('French Practice: request failed');
  res.status(status).json({error:status===500?'Impossible d’enregistrer ou de charger les données. Réessaie.':'Requête invalide.'});
 }; app.use(handle);
 return app;
}
