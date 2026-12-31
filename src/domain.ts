import { z } from 'zod';
import type { Span, Token, QueueItem, Progress, State, DrillType } from './contracts.ts';
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const text = (max:number) => z.string().trim().min(1).max(max);
export const drillFormats = z.enum(['spot-and-correct','fill-blank','conjugation','listening','reading']);
const spotSchema = z.object({
  type:z.literal('spot-and-correct').optional(),
  id:slug, skill:slug, prompt:text(350), context:text(350).optional(), errorSpan:text(100),
  acceptedReplacements:z.array(z.string().max(160).refine(s=>s===s.trim())).min(1).max(12),
  joinNext:z.boolean().optional(), spotHint:text(350), fixHint:text(350), explanation:text(600),
  source:z.object({note:text(200),reference:text(250),basis:z.enum(['adapted-correction','lesson-variation','question','direct-request'])}).strict(),
}).strict();
const typedFields=spotSchema.omit({type:true,errorSpan:true,spotHint:true,joinNext:true}).extend({
  acceptedReplacements:z.array(text(160).refine(s=>!s.includes('___'))).min(1).max(12),
});
const blankSchema=typedFields.extend({type:z.literal('fill-blank')});
const conjugationSchema=typedFields.extend({type:z.literal('conjugation'),infinitive:text(70),tense:text(100)});
export const listeningFamilies=z.enum(['images','image-response','announcement','voicemail','street-opinions','radio-column','interview','radio-feature','miscellaneous']);
const media=(ext:string)=>z.string().max(110).regex(new RegExp(`^[a-z0-9-]+[.]${ext}$`));
const listeningSchema=spotSchema.pick({id:true,skill:true,prompt:true,context:true,source:true}).extend({
 type:z.literal('listening'),family:listeningFamilies,audio:media('mp3'),transcript:text(5000),
 questions:z.array(z.object({prompt:text(350),image:media('png').optional(),choices:z.array(z.object({label:text(200),image:media('png').optional()}).strict()).min(3).max(5),correct:z.number().int().min(0),explanation:text(600)}).strict()).min(1).max(5),
}).strict().refine(d=>{
 const count=d.family==='street-opinions'?3:['interview','radio-feature'].includes(d.family)?2:1;
 return d.skill===`listening-${d.family}`&&d.questions.length===count&&d.questions.every(q=>
   q.correct<q.choices.length&&new Set(q.choices.map(c=>c.label.toLocaleLowerCase('fr'))).size===q.choices.length&&
   (d.family==='images'
     ?q.choices.length===4&&q.choices.every(c=>c.image)&&new Set(q.choices.map(c=>c.image)).size===4&&!q.image
     :d.family==='image-response'
       ?q.choices.length===4&&q.choices.every(c=>!c.image)&&!!q.image
       :q.choices.every(c=>!c.image)&&!q.image));
},'Invalid listening family, question count, or choices');
const readingFamilies=z.enum(['everyday','cloze','scan','professional','press']);
const readingChoice=z.object({label:text(200)}).strict();
const readingQuestion=z.object({prompt:text(350),choices:z.array(readingChoice).length(4),correct:z.number().int().min(0).max(3),evidence:text(350),explanation:text(600)}).strict();
const readingSchema=spotSchema.pick({id:true,skill:true,prompt:true,context:true,source:true}).extend({
 type:z.literal('reading'),family:readingFamilies,document:text(5000),questions:z.array(readingQuestion).min(1).max(5),
}).strict().refine(d=>d.skill===`reading-${d.family}`&&d.questions.every(q=>
 d.document.includes(q.evidence)&&new Set(q.choices.map(c=>normalize(c.label))).size===4),'Invalid reading family, answer choices, or evidence');
const drillSchema=z.union([spotSchema,blankSchema,conjugationSchema,listeningSchema,readingSchema]);
type ListeningDrill=z.infer<typeof listeningSchema>;
const mediaUrl=(name:string)=>'/listening-media/'+name;
export function publicListening(d:ListeningDrill){
 return {audio:mediaUrl(d.audio),questions:d.questions.map(q=>({prompt:q.prompt,...(q.image?{image:mediaUrl(q.image)}:{}),choices:q.choices.map(c=>({label:c.label,...(c.image?{image:mediaUrl(c.image)}:{})}))}))};
}
type ReadingDrill=z.infer<typeof readingSchema>;
export function publicReading(d:ReadingDrill){
 return {document:d.document,questions:d.questions.map(q=>({prompt:q.prompt,choices:q.choices.map(({label})=>({label}))}))};
}
export function isChoiceDrill(d:Drill):d is ListeningDrill|ReadingDrill{return d.type==='listening'||d.type==='reading';}
export function choiceSelections(d:ListeningDrill|ReadingDrill,answer:string){
 if(!/^[0-4](?:,[0-4])*$/.test(answer))return;
 const values=answer.split(',').map(Number);
 if(values.length===d.questions.length&&values.every((n,i)=>n<d.questions[i].choices.length))return values;
}
type SpotDrill=z.infer<typeof spotSchema>;
export type Drill = z.infer<typeof drillSchema>;
export const formatOf=(drill:Drill):DrillType=>drill.type??'spot-and-correct';
export const needsSpot=(d:Drill):d is SpotDrill=>d.type===undefined||d.type==='spot-and-correct';
export type StoredDrill = {_id:string;revision:number;drill:Drill;hidden:boolean;createdAt?:Date;updatedAt?:Date};
export type Input = Span|{answer:string};
export type Event = {requestId:string;input:Input;stage:'spot'|'fix';correct:boolean;tryNumber:number;hintUsed:boolean;locationRevealed:boolean;at:Date;result:State};
export type StoredAttempt = {_id:string;drillId:string;revision:number;drill:Drill;createdAt:Date;completedAt?:Date;state:State;events:Event[]};
export function tokensOf(s:string):Token[] {
  return Array.from(s.matchAll(/[\p{L}\p{N}]+(?:[‐‑-][\p{L}\p{N}]+)*/gu), m=>({text:m[0],start:m.index,end:m.index+m[0].length}));
}
export function targetOf(d:SpotDrill):Span {
  const tokens=tokensOf(d.prompt), found:Span[]=[];
  for(const t of tokens){
    const end=t.start+d.errorSpan.length;
    if(d.prompt.slice(t.start,end)===d.errorSpan && tokens.some(x=>x.end===end)) found.push({start:t.start,end});
  }
  if(found.length!==1) throw new Error('Each drill must have exactly one selectable target');
  return found[0];
}
export function parseFile(x:unknown):Drill[] {
  const {type,drills}=z.object({formatVersion:z.literal(1),language:z.literal('fr'),type:drillFormats,drills:z.array(drillSchema).min(1).max(500)}).strict().parse(x);
  if(new Set(drills.map(d=>d.id)).size!==drills.length) throw new Error('Duplicate drill ID');
  for(const d of drills){
    if(formatOf(d)!==type) throw new Error('Each drill must match the pack type');
    if(isChoiceDrill(d)) continue;
    if(!needsSpot(d)){
      if((d.prompt.match(/_+/g)??[]).join()!=='___') throw new Error('A typed drill needs exactly one blank');
      continue;
    }
    const t=targetOf(d);
    if(d.acceptedReplacements.some(r=>normalize(r)===normalize(d.errorSpan))) throw new Error('A fix cannot be the original target');
    if(d.joinNext && (!/^\s+\p{L}/u.test(d.prompt.slice(t.end)) || d.acceptedReplacements.some(r=>!/[’']$/.test(r)))) throw new Error('Invalid elision');
  }
  return drills;
}
function normalize(s:string){return s.normalize('NFC').toLocaleLowerCase('fr').replace(/[’‘ʼ]/g,"'").replace(/[‐‑]/g,'-').replace(/\s+/g,' ').replace(/ +([?!:;])/g,'$1').trim();}
export function corrected(d:Drill,r?:string):string {
  if(isChoiceDrill(d))return d.questions.map(q=>q.choices[q.correct].label).join(' · ');
  r??=d.acceptedReplacements[0];
  if(!needsSpot(d)) return d.prompt.replace('___',()=>r);
  const {start,end}=targetOf(d);
  let left=d.prompt.slice(0,start), right=d.prompt.slice(end);
  if(d.joinNext || !r) right=right.trimStart();
  if(!r && /^[.!?,;:]/.test(right)) left=left.trimEnd();
  const result=left+r+right;
  return !r && start===0 ? result.charAt(0).toLocaleUpperCase('fr')+result.slice(1) : result;
}
export function fixMatches(d:Drill,input:string){
  if(isChoiceDrill(d))return choiceSelections(d,input)?.every((n,i)=>n===d.questions[i].correct)??false;
  const value=normalize(input);
  return d.acceptedReplacements.some(r=>r==='' ? input==='' || value===normalize(corrected(d,r)) : value===normalize(r) || value===normalize(corrected(d,r)) || (needsSpot(d) && d.joinNext && value===normalize(r+(tokensOf(d.prompt.slice(targetOf(d).end))[0]?.text??''))));
}
export function transition(a:StoredAttempt,input:Input,requestId:string,at:Date):{event:Event;state:State} {
  const stage=a.state.stage;
  if(stage==='done' || (stage==='fix')!==('answer' in input)) throw new Error('Invalid stage');
  const {drill}=a;
  if(isChoiceDrill(drill)){
    const selections='answer' in input?choiceSelections(drill,input.answer):undefined;
    if(!selections)throw new Error(drill.type==='listening'?'Invalid listening choices':'Invalid reading choices');
    const results=drill.questions.map((q,i)=>({prompt:q.prompt,selected:selections[i],correct:q.correct,answer:q.choices[q.correct].label,explanation:q.explanation}));
    const score=results.filter(r=>r.selected===r.correct).length;
    const correct=score===drill.questions.length;
    const state:State={stage:'done',version:a.state.version+1,message:`${score} / ${drill.questions.length} bonnes réponses`,...(drill.type==='listening'?{transcript:drill.transcript,listeningResults:results}:{readingResults:results.map((r,i)=>({...r,evidence:drill.questions[i].evidence}))})};
    return {state,event:{requestId,input,correct,stage:'fix',tryNumber:1,hintUsed:false,locationRevealed:false,at,result:state}};
  }
  const target=needsSpot(drill)?targetOf(drill):undefined;
  if(stage==='spot'&&!target) throw new Error('This drill has no spotting step');
  const correct='answer' in input ? fixMatches(drill,input.answer) : input.start===target?.start && input.end===target?.end;
  const prior=a.events.filter(e=>e.stage===stage).length;
  const revealed=a.events.some(e=>e.stage==='spot' && !e.correct && e.tryNumber===2);
  const state:State={stage,version:a.state.version+1};
  if(correct || prior===1){
    if(stage==='spot') Object.assign(state,{stage:'fix',target,message:correct?'Erreur repérée.':'Voici le passage à corriger.'});
    else Object.assign(state,{stage:'done',...(target?{target}:{}),corrected:corrected(drill),explanation:drill.explanation,message:correct?(needsSpot(drill)?'Bien corrigé !':'Bonne réponse !'):'Voici la correction.'});
  }else Object.assign(state,{hint:stage==='spot'&&needsSpot(drill)?drill.spotHint:drill.fixHint,...(stage==='fix'&&target?{target}:{}),message:'Essaie encore une fois.'});
  return {state,event:{requestId,input,correct,stage,tryNumber:prior+1,hintUsed:prior>0,locationRevealed:revealed,at,result:state}};
}
const labels:Record<string,string>={
 'reading-everyday':'Documents de la vie quotidienne','reading-cloze':'Phrases et textes à compléter','reading-scan':'Lecture rapide de documents','reading-professional':'Documents administratifs et professionnels','reading-press':'Articles de presse',
 'listening-images':'Associer une conversation à une image','listening-image-response':'Choisir la proposition qui correspond à l’image','listening-announcement':'Annonces publiques','listening-voicemail':'Messages sur répondeur','listening-street-opinions':'Micros-trottoirs','listening-radio-column':'Chroniques radio','listening-interview':'Interviews','listening-radio-feature':'Reportages radio','listening-miscellaneous':'Documents audio variés',
 'preposition-before-possessive':'Prépositions et possessifs','subjunctive-after-pour-que':'Subjonctif après « pour que »','spelling-faire':'Orthographe de « faire »','spelling-exercice':'Orthographe de « exercice »','definite-article-elision':'Élision de l’article','hypothetical-si-imparfait':'Les phrases avec si','affirmative-imperative-pronoun':'Pronoms à l’impératif','negation-nulle-part':'Négation : nulle part','meme-before-plural-noun':'Accord de « même »','prendre-present-je':'Présent de « prendre »','adjective-feminine-agreement':'Accord de l’adjectif','passe-compose-auxiliary-avoir-nous':'Passé composé : auxiliaire avoir','passe-compose-etre-agreement':'Passé composé : accord avec être',
};
export const label=(id:string)=>labels[id]??id.replaceAll('-',' ');
function outcomes(a:StoredAttempt){
 const spot=a.events.filter(e=>e.stage==='spot').find(e=>e.correct)?.tryNumber??0;
 const fix=a.events.filter(e=>e.stage==='fix').find(e=>e.correct)?.tryNumber??0;
 const hasSpot=needsSpot(a.drill);
 return {spot,fix,hasSpot,independent:(!hasSpot||spot===1)&&fix===1};
}
const due=(a:StoredAttempt)=>new Date(a.completedAt!.getTime()+(outcomes(a).independent?3:1)*86400000);
const completed=(a:StoredAttempt[])=>a.filter(x=>x.completedAt).sort((x,y)=>y.completedAt!.getTime()-x.completedAt!.getTime());
export function progress(all:StoredAttempt[],drills:StoredDrill[]):Progress {
  const finished=completed(all);
  const skills=new Set([...drills.filter(x=>!x.hidden).map(x=>x.drill.skill),...finished.map(a=>a.drill.skill)]);
  const summary=[...skills].map(skill=>{
    const attempts=finished.filter(a=>a.drill.skill===skill), results=attempts.map(outcomes);
    return {skill,label:label(skill),attempts:attempts.length,spotAttempts:results.filter(r=>r.hasSpot).length,spotFirst:results.filter(r=>r.spot===1).length,fixFirst:results.filter(r=>r.fix===1).length,independent:results.filter(r=>r.independent).length,dueAt:attempts[0]?due(attempts[0]).toISOString():null};
  }).sort((a,b)=>a.label.localeCompare(b.label,'fr'));
  const words=(n:number)=>n===1?'Premier essai':n===2?'Après indice':'Révélé';
  const recent=finished.filter(a=>!outcomes(a).independent).slice(0,15).map(a=>{
    const r=outcomes(a);
    if(isChoiceDrill(a.drill)){
     const selections=a.state.listeningResults??a.state.readingResults??[];
     const q=a.drill.questions;
     return {skill:a.drill.skill,label:label(a.drill.skill),prompt:a.drill.prompt,answer:selections.filter(s=>s.selected!==s.correct).map(s=>q[selections.indexOf(s)].choices[s.selected].label).join(' · '),corrected:corrected(a.drill),explanation:selections.filter(s=>s.selected!==s.correct).map(s=>('evidence' in s?`« ${s.evidence} » `:'')+s.explanation).join(' · '),at:a.completedAt!.toISOString(),spot:null,fix:a.state.message??'À revoir'};
    }
    const wrong=a.events.filter(e=>!e.correct).map(({input,stage})=>`${stage==='spot'?'Repérage':r.hasSpot?'Correction':'Réponse'} : ${'answer' in input ? input.answer||'Suppression' : a.drill.prompt.slice(input.start,input.end)}`);
    return {skill:a.drill.skill,label:label(a.drill.skill),prompt:a.drill.prompt,answer:wrong.join(' · '),corrected:corrected(a.drill),explanation:a.drill.explanation,at:a.completedAt!.toISOString(),spot:r.hasSpot?words(r.spot):null,fix:words(r.fix)};
  });
  return {skills:summary,recent};
}
export function schedule(drills:StoredDrill[],all:StoredAttempt[],skill:string|undefined,now:Date,type?:DrillType):QueueItem[]{
 const pool=drills.filter(d=>!d.hidden&&(!skill||d.drill.skill===skill)&&(!type||formatOf(d.drill)===type));
 const done=completed(all), latest=new Map<string,StoredAttempt>();
 for(const a of done) if(!latest.has(a.drill.skill)) latest.set(a.drill.skill,a);
 const seen=new Set(done.map(a=>a.drillId));
 const groups=[...latest.entries()].filter(([s,a])=>(!skill||s===skill)&&due(a)<=now).sort((a,b)=>due(a[1]).getTime()-due(b[1]).getTime());
 const picked=new Set<string>();
 const make=(d:StoredDrill,kind:QueueItem['kind']):QueueItem=>({id:d._id,skill:d.drill.skill,label:label(d.drill.skill),type:formatOf(d.drill),kind});
 const reviews=groups.flatMap(([s,a])=>{
   const options=pool.filter(d=>d.drill.skill===s);
   const selection=options.find(d=>!seen.has(d._id))??options.find(d=>d._id!==a.drillId)??options[0];
   if(!selection)return []; picked.add(selection._id); return [make(selection,'review')];
 });
 const byFormat=new Map<DrillType,StoredDrill[]>();
 for(const d of pool.filter(d=>!picked.has(d._id)&&!seen.has(d._id))){
   const kind=formatOf(d.drill);
   if(!byFormat.has(kind))byFormat.set(kind,[]);
   byFormat.get(kind)!.push(d);
 }
 const formats=[...byFormat.values()];
 const fresh:QueueItem[]=[];
 for(let i=0; i<6&&formats.some(list=>list.length>i); i++){
   for(const list of formats)if(list[i])fresh.push(make(list[i],'new'));
 }
 if(skill||type==='listening'||type==='reading') return [...reviews,...fresh,...pool.filter(d=>!picked.has(d._id)&&seen.has(d._id)).map(d=>make(d,'topic'))].slice(0,6);
 if(!reviews.length||!fresh.length)return [...reviews,...fresh].slice(0,6);
 const reserved=Math.min(2,fresh.length);
 const ordered=[...reviews.slice(0,6-reserved),...fresh,...reviews.slice(6-reserved)];
 return ordered.slice(0,6);
}
