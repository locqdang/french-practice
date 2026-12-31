import {formatOf,isChoiceDrill,label} from './domain.ts';
import type {StoredDrill} from './domain.ts';
import type {DrillSearchResult,DrillSearchPage} from './contracts.ts';

const pageSize=20;
function words(text:string){
 return text.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('œ','oe').replaceAll('æ','ae').match(/[\p{L}\p{N}]+/gu)??[];
}
export const searchTerms=(query:string)=>[...new Set(words(query))];
const match=(word:string,term:string)=>word===term||(term.length>=3&&word.startsWith(term));

export function searchDrills(content:StoredDrill[],terms:string[],requestedPage:number):DrillSearchPage{
 const results:DrillSearchResult[]=[];
 if(terms.length) for(const {_id,hidden,drill} of content){
  if(hidden)continue;
  const topic=label(drill.skill);
  // Search the stimulus, not grading feedback. Transcripts are match-only; previews stay prompt-only.
  const fields=[drill.prompt,drill.context??'',topic];
  if(drill.type==='conjugation')fields.push(drill.infinitive,drill.tense);
  if(drill.type==='reading')fields.push(drill.document);
  if(drill.type==='listening')fields.push(drill.transcript);
  const questions=isChoiceDrill(drill)?drill.questions.map(q=>({
   prompt:q.prompt,words:[q.prompt,...q.choices.map(choice=>choice.label)].flatMap(words),
  })):[];
  const searchable=[...fields.flatMap(words),...questions.flatMap(q=>q.words)];
  if(!terms.every(term=>searchable.some(word=>match(word,term))))continue;
  results.push({id:_id,label:topic,type:formatOf(drill),prompt:drill.prompt,
   questions:questions.filter(q=>terms.some(term=>q.words.some(word=>match(word,term)))).map(q=>q.prompt)});
 }
 const total=results.length,pages=Math.max(1,Math.ceil(total/pageSize)),page=Math.min(requestedPage,pages);
 return {items:results.slice((page-1)*pageSize,page*pageSize),total,page,pages};
}
