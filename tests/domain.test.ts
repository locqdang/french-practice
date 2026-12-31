import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import { parseFile, targetOf, fixMatches, corrected, transition, schedule, progress, needsSpot, publicListening } from '../src/domain.ts';
import type { StoredAttempt, StoredDrill } from '../src/domain.ts';
import {searchDrills,searchTerms} from '../src/search.ts';

test('search matches public passages and all choices without exposing private material',()=>{
 const [reading]=parseFile(JSON.parse(readFileSync('content/starter-reading.fr.json','utf8')));
 const [listening]=parseFile(JSON.parse(readFileSync('content/starter-listening.fr.json','utf8')));
 const content=[reading,listening].map(drill=>({_id:drill.id,revision:1,drill,hidden:false}));
 const results=(q:string)=>searchDrills(content,searchTerms(q),1).items;
 assert.deepEqual(results('travaux').map(x=>x.id),[reading.id]);
 assert.deepEqual(results('cour').map(x=>x.id),[reading.id]);
 assert.deepEqual(results('COLIS travaux livreur'),[{id:reading.id,label:'Documents de la vie quotidienne',type:'reading',prompt:'Avis aux résidents',questions:['Que doit faire un livreur qui arrive lundi à 10 h ?']}]);
 for(const q of ['bibliotheque','cafe']){
  assert.deepEqual(results(q),[{id:listening.id,label:'Associer une conversation à une image',type:'listening',prompt:'Un message à propos d’un téléphone',questions:['Où Karim a-t-il laissé son téléphone ?']}]);
 }
 assert.deepEqual(results('banquette'),[{id:listening.id,label:'Associer une conversation à une image',type:'listening',prompt:'Un message à propos d’un téléphone',questions:[]}]);
 assert.deepEqual(results('hypothèse'),[]);
});
const drills = parseFile(JSON.parse(readFileSync('content/starter-drills.fr.json','utf8')));
const at = new Date('2026-12-09T17:00:00Z');
test('reading starter covers five families and validates a grounded single answer per question',()=>{
 const raw=JSON.parse(readFileSync('content/starter-reading.fr.json','utf8'));
 const pack=parseFile(raw);
 assert.equal(pack.length,10);
 assert.equal(new Set(pack.map(d=>d.skill)).size,5);
 const item=pack[0];if(item.type!=='reading')throw new Error('Expected reading');
 assert.equal(needsSpot(item),false);
 assert.equal(pack.flatMap(d=>d.type==='reading'?d.questions:[]).length,14);
 for(const invalid of [
  {...raw.drills[0].questions[0],correct:4},
  {...raw.drills[0].questions[0],evidence:'Texte absent'},
  {...raw.drills[0].questions[0],choices:Array(4).fill({label:'Même réponse'})}
 ]) assert.throws(()=>parseFile({...raw,drills:[{...raw.drills[0],questions:[invalid]}]}));
 const attempt:StoredAttempt={_id:'reading-test',drillId:item.id,revision:1,drill:item,createdAt:at,state:{stage:'fix',version:0},events:[]};
 assert.throws(()=>transition(attempt,{answer:'4'},'bad',at));
 const {event,state}=transition(attempt,{answer:'0'},'answer',at);
 assert.equal(state.stage,'done');assert.equal(event.correct,false);
 assert.equal(state.readingResults?.[0].evidence,item.questions[0].evidence);
 const row:StoredDrill={_id:item.id,revision:1,drill:item,hidden:false,createdAt:at};
 const done={...attempt,state,events:[event],completedAt:at};
 assert.equal(progress([done],[row]).recent[0].answer,'Entrer par la cour.');
 assert.equal(schedule([row],[done],undefined,at,'reading')[0].id,item.id);
});

const first = drills[0];
if(!needsSpot(first)) throw new Error('Invalid spotting fixture');
function start(): StoredAttempt {
  return {_id:'attempt', drillId:first.id, revision:1, drill:first, createdAt:at, state:{stage:'spot',version:0}, events:[]};
}
test('12 unique seeds validate; malformed span and duplicate IDs fail', () => {
  assert.equal(drills.length,12);
  const root = {formatVersion:1,language:'fr',type:'spot-and-correct'};
  assert.throws(()=>parseFile({...root,drills:[{...first,errorSpan:'arr'}]}));
  assert.throws(()=>parseFile({...root,drills:[first,first]}));
});
test('elision and deletion reconstruct the sentence; accents and hyphens matter',()=>{
  const e=drills.filter(needsSpot).find(d=>d.joinNext)!;
  assert.equal(corrected(e),'On corrige l’exercice ensemble ?');
  assert(fixMatches(e,"l'exercice"));
  assert(fixMatches(e,"On corrige l'exercice ensemble?"));
  assert(!fixMatches(e,"l' exercice"));
  assert(!fixMatches(first,'a'));
  assert(!fixMatches(drills.find(d=>d.id==='imperative-pronoun-01')!,'Attends moi'));
  const deletion=drills.filter(needsSpot).find(d=>d.acceptedReplacements[0]==='')!;
  assert.equal(corrected(deletion),'Je ne trouve mes clés nulle part.');
  assert(fixMatches(deletion,''));
  assert(!fixMatches(deletion,' '));
});
test('two missed spots reveal only location; first fix is not independent',()=>{
  const a=start();
  function take(input:{start:number;end:number}|{answer:string}){
    const {event,state}=transition(a,input,`request-${a.events.length}`,at);
    a.state=state; a.events.push(event); if(state.stage==='done') a.completedAt=at;
    return state;
  }
  assert(take({start:0,end:8}).hint);
  const reveal=take({start:0,end:8});
  assert.equal(reveal.stage,'fix'); assert.deepEqual(reveal.target,targetOf(first)); assert.equal(reveal.corrected,undefined);
  const done=take({answer:'à'});
  assert.equal(done.stage,'done'); assert.equal(a.events[2].locationRevealed,true);
  assert.throws(()=>take({answer:'à'}));
  const result=progress([a],[]).skills[0];
  assert.deepEqual([result.spotFirst,result.fixFirst,result.independent],[0,1,0]);
  assert.equal(result.dueAt,'2026-12-10T17:00:00.000Z');
});
test('failed correction retry reveals the answer and closes the drill',()=>{
 const a=start();
 for(const [i,input] of [targetOf(first),{answer:'au'},{answer:'a'}].entries()){
  const {event,state}=transition(a,input,`request-${i}`,at);a.state=state;a.events.push(event);
  if(i===1)assert(state.hint);
 }
 assert.equal(a.state.stage,'done');assert.equal(a.state.corrected,'Personne n’est arrivé à notre resto.');
 assert.throws(()=>transition(a,{answer:'à'},'later',at));
});
test('typed formats start with an answer, hint once, and never count as missed spotting',()=>{
 const root={formatVersion:1,language:'fr',type:'conjugation'};
 const conjugation={type:'conjugation',id:'comprendre-nous',skill:'present-comprendre',prompt:'Nous ___ la question.',infinitive:'comprendre',tense:'Présent de l’indicatif',acceptedReplacements:['comprenons'],fixHint:'Le sujet est « nous ».',explanation:'Nous comprenons.',source:first.source};
 assert.throws(()=>parseFile({...root,drills:[{...conjugation,prompt:'Nous ___ la ___.'}]}));
 assert.throws(()=>parseFile({...root,type:'fill-blank',drills:[conjugation]}));
 const [d]=parseFile({...root,drills:[conjugation]}); const a={...start(),drill:d,drillId:d.id}; a.state.stage='fix';
 const one=transition(a,{answer:'Nous comprenons la question.'},'one',at);
 assert.equal(one.state.corrected,'Nous comprenons la question.'); assert(!one.state.target);
 a.events.push(one.event); a.completedAt=at;
 assert.deepEqual(progress([a],[]).skills.map(s=>[s.spotAttempts,s.fixFirst,s.independent]),[[0,1,1]]);
 const again={...start(),drill:d,drillId:d.id}; again.state.stage='fix';
 const wrong=transition(again,{answer:'comprend'},'wrong',at); assert(wrong.state.hint);assert(!wrong.state.corrected);
 again.state=wrong.state; again.events.push(wrong.event);
 const final=transition(again,{answer:'comprenons'},'final',at);assert(final.event.hintUsed);assert.equal(final.state.stage,'done');
});
test('mixed session includes a due variant and new skills; topic stays scoped',()=>{
  const a=start();
  const one=transition(a,targetOf(first),'one',at); a.state=one.state;a.events.push(one.event);
  const two=transition(a,{answer:'à'},'two',at);a.state=two.state;a.events.push(two.event);a.completedAt=at;
  const pool:StoredDrill[]=drills.slice(0,7).map(drill=>({_id:drill.id,revision:1,drill,hidden:false}));
  pool.push({_id:'variant',revision:1,drill:{...first,id:'variant'},hidden:false});
  const future=new Date('2026-12-14T17:00:00Z');
  const mixed=schedule(pool,[a],undefined,future);
  assert.equal(mixed[0].id,'variant'); assert.equal(mixed[0].kind,'review'); assert(mixed.some(x=>x.kind==='new')); assert(mixed.length<=6);
  assert(schedule(pool,[a],first.skill,at).every(x=>x.skill===first.skill));
});

test('listening pack grades a whole clip and reveals the transcript only after submission',()=>{
 const [drill]=parseFile({formatVersion:1,language:'fr',type:'listening',drills:[{
  type:'listening',id:'test-interview',family:'interview',skill:'listening-interview',prompt:'Interview',audio:'test-interview.mp3',transcript:'Le texte complet.',
  questions:[{prompt:'Quel jour ?',choices:[{label:'Lundi'},{label:'Mardi'},{label:'Jeudi'}],correct:1,explanation:'Elle dit mardi.'},{prompt:'Où ?',choices:[{label:'Ici'},{label:'Lyon'},{label:'Paris'}],correct:2,explanation:'Elle dit Paris.'}],
  source:{note:'Fixture',reference:'Test',basis:'lesson-variation'},
 }]});
 const attempt={_id:'try',drillId:drill.id,revision:1,drill,createdAt:new Date(),state:{stage:'fix' as const,version:0},events:[]};
 assert.equal(attempt.state.version,0);
 assert.throws(()=>transition(attempt,{answer:'2,4'},'bad',new Date()),/Invalid listening choices/);
 const graded=transition(attempt,{answer:'0,2'},'once',new Date());
 assert.equal(graded.state.stage,'done');
 assert.equal(graded.event.correct,false);
 assert.equal(graded.state.transcript,'Le texte complet.');
 assert.deepEqual(graded.state.listeningResults?.map(({selected,correct})=>[selected,correct]),[[0,1],[2,2]]);
});

test('image-response listening pack shows one image with four text answers and rejects other shapes',()=>{
 const root={formatVersion:1,language:'fr',type:'listening'};
 const drill={
  type:'listening',id:'test-image-response',family:'image-response',skill:'listening-image-response',prompt:'Image et propositions',
  audio:'test-image-response.mp3',transcript:'Texte.',
  questions:[{prompt:'Regardez l’image, écoutez les quatre propositions.',image:'test-image-response.png',
   choices:[{label:'Aaa'},{label:'Bbb'},{label:'Ccc'},{label:'Ddd'}],correct:1,explanation:'B correspond.'}],
  source:{note:'Fixture',reference:'Test',basis:'lesson-variation'},
 };
 const [ok]=parseFile({...root,drills:[drill]});
 assert.equal(ok.type,'listening');
 assert.equal(publicListening(ok).questions[0].image,'/listening-media/test-image-response.png');
 assert.throws(()=>parseFile({...root,drills:[{...drill,questions:[{...drill.questions[0],choices:[{label:'Aaa',image:'x.png'},{label:'Bbb'},{label:'Ccc'},{label:'Ddd'}]}]}]}));
 assert.throws(()=>parseFile({...root,drills:[{...drill,questions:[{...drill.questions[0],image:undefined}]}]}));
 assert.throws(()=>parseFile({...root,drills:[{...drill,id:'test-other',family:'miscellaneous',skill:'listening-miscellaneous',questions:[{...drill.questions[0]}]}]}));
 assert.throws(()=>parseFile({...root,drills:[{...drill,id:'test-images',family:'images',skill:'listening-images',questions:[{...drill.questions[0]}]}]}));
});
