import {request} from 'node:http';
import {z} from 'zod';

import {writingTopics} from './writing-topics.ts';
import type {WritingTopic} from './writing-topics.ts';
export {writingTopics};
export type {WritingTopic} from './writing-topics.ts';
export const writingRubric='tef-practice-2026-v1';
export const writingCategories=['accord','temps et modes','syntaxe','prépositions','lexique','orthographe','ponctuation'] as const;
const mark=z.number().int().min(0).max(699);
const bands=['<A1','A1','A2','B1','B2','C1','C2'] as const;
export type WritingBand=(typeof bands)[number];
export function estimateBand(score:number):WritingBand{return bands[Math.floor(mark.parse(score)/100)];}
export function pairedEstimate(a:number,b:number){const score=Math.round((mark.parse(a)+mark.parse(b))/2);return {score,level:estimateBand(score)};}
export const draftMax=6000;
const draftSchema=z.object({topicId:z.string(),draft:z.string().max(draftMax).trim().min(1)}).strict();
const submissionSchema=draftSchema.extend({draft:z.string().max(draftMax).refine(s=>!!s.trim()),requestId:z.uuid(),threadId:z.uuid().optional(),baseVersion:z.number().int().min(1).optional()}).refine(s=>(s.threadId===undefined)===(s.baseVersion===undefined));
export type WritingSubmission=z.infer<typeof submissionSchema>;
export function parseWritingSubmission(value:unknown){const p=submissionSchema.safeParse(value);if(p.success&&writingTopics.some(t=>t.id===p.data.topicId))return p.data;}
const note=z.string().trim().min(1).max(500);
export const feedbackSchema=z.object({
 task:note,strength:note,organization:note,development:note,language:note,
 practiceMark:mark,
 corrections:z.array(z.object({quote:z.string().min(1).max(300),replacement:z.string().max(300),reason:note,category:z.enum(writingCategories)}).strict()).max(8),
 style:z.array(note).max(3),priorities:z.array(note).max(3),
}).strict();
export type WritingInput=z.infer<typeof draftSchema>;
export type WritingFeedback=z.infer<typeof feedbackSchema>;
const topicSnapshot=z.object({id:z.string(),section:z.enum(['A','B']),title:note,minimum:z.union([z.literal(80),z.literal(200)]),instruction:note,stimulus:z.string().min(1).max(1500)}).strict().refine(t=>t.minimum===(t.section==='A'?80:200));
export type WorkerWritingInput=WritingInput&{topic?:WritingTopic};
export type WritingGrader=(input:WorkerWritingInput)=>Promise<unknown>;
export function parseDraft(input:unknown){
 const checked=draftSchema.safeParse(input);
 if(checked.success&&writingTopics.some(topic=>topic.id===checked.data.topicId))return checked.data;
}
export function parseWorkerDraft(value:unknown){const p=draftSchema.extend({topic:topicSnapshot.optional()}).safeParse(value);if(p.success&&(p.data.topic?p.data.topic.id===p.data.topicId:writingTopics.some(t=>t.id===p.data.topicId)))return p.data;}
export function verifyFeedback(value:unknown,draft:string):WritingFeedback {
 const feedback=feedbackSchema.parse(value);
 if(feedback.corrections.some(c=>!c.quote.trim()||!draft.includes(c.quote)||c.quote===c.replacement))throw new Error('Invalid writing quote');
 return feedback;
}
export class WritingFailure extends Error {
 readonly status:429|502|503|504;
 constructor(status:429|502|503|504){super('Writing provider unavailable');this.status=status;}
}
export function connectWriting(socketPath:string):WritingGrader {
 return input=>new Promise((resolve,reject)=>{
  const body=JSON.stringify(input), signal=AbortSignal.timeout(85_000);
  const req=request({socketPath,path:'/correct',method:'POST',signal,headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}},res=>{
   res.on('error',()=>reject(new WritingFailure(signal.aborted?504:502)));
   if(res.statusCode!==200){
    const code=res.statusCode;res.resume();
    reject(new WritingFailure(code===429||code===503||code===504?code:502));return;
   }
   let text='';res.setEncoding('utf8');
   res.on('data',chunk=>{text+=chunk;if(text.length>24_000){reject(new WritingFailure(502));res.destroy();}});
   res.on('end',()=>{try{resolve(JSON.parse(text));}catch{reject(new WritingFailure(502));}});
  });
  req.on('error',()=>reject(new WritingFailure(signal.aborted?504:503)));
  req.end(body);
 });
}
