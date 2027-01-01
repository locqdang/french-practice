<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue';
import {requestId} from './request-id.ts';
import Writing from './Writing.vue';
import type {WritingSubmission,WritingTopic} from '../src/writing.ts';
import type {PublicMock,WritingHistory,WritingRecord} from '../src/writing-history.ts';
import type {DrillSearchPage, DrillSearchResult, DrillType, Progress, Prompt, QueueItem, Span, State, Topic} from '../src/contracts.ts';
type View='loading'|'login'|'home'|'topics'|'search'|'practice'|'progress'|'writing';
const writing=ref<{available:boolean;topics:WritingTopic[]}>({available:false,topics:[]});
const writingHistory=ref<WritingHistory>();
const view=ref<View>('loading'), busy=ref(false), error=ref(''), signedIn=ref(false);
const username=ref(''), password=ref(''), topics=ref<Topic[]>([]);
const format=ref<DrillType|''>('');
const formatLabels:Record<DrillType,string>={'spot-and-correct':'Repérage et correction','fill-blank':'Texte à trous',conjugation:'Conjugaison',listening:'Compréhension orale',reading:'Compréhension écrite'};
function query(skill?:string){
 const params=new URLSearchParams();
 if(skill)params.set('skill',skill);
 if(format.value)params.set('type',format.value);
 return params.size?'?'+params.toString():'';
}
const searchText=ref(''), searchPage=ref<DrillSearchPage>(), searchInput=ref<HTMLInputElement>();
const searchPractice=ref(false);
const queue=ref<Pick<QueueItem,'id'|'label'>[]>([]), position=ref(0), prompt=ref<Prompt>(), stage=ref<State>();
const stats=ref<Progress>({skills:[],recent:[]}), fix=ref(''), selection=ref<Span>(), anchor=ref<number>(), selectionEnd=ref<number>();
const chosen=ref<number[]>([]);
const reviewingQuestion=ref(false), exerciseHeading=ref<HTMLHeadingElement>();
const questions=computed(()=>prompt.value?.reading?.questions??prompt.value?.listening?.questions??[]);
const ready=computed(()=>questions.value.length>0&&questions.value.every((_,i)=>Number.isInteger(chosen.value[i])));
const mediaError=ref(false);
const audioPlayer=ref<HTMLAudioElement|null>(null);
const skipSeconds=5;
const audioTime=ref(0), audioDuration=ref(0), audioPlaying=ref(false);
function syncAudio(event:Event){
 const audio=event.currentTarget as HTMLAudioElement;
 audioTime.value=audio.currentTime;
 audioDuration.value=Number.isFinite(audio.duration)?audio.duration:0;
 audioPlaying.value=!audio.paused&&!audio.ended;
}
function formatAudioTime(seconds:number){
 const whole=Math.floor(seconds);
 return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}`;
}
function toggleAudio(){
 const audio=audioPlayer.value;
 if(!audio||audio.error)return;
 if(audio.paused||audio.ended)void audio.play().catch(()=>{});
 else audio.pause();
}
function seekAudio(time:number){
 const audio=audioPlayer.value;
 if(!audio||!Number.isFinite(audio.duration))return;
 audio.currentTime=Math.max(0,Math.min(audio.duration,time));
 audioTime.value=audio.currentTime;
}
function skipAudio(offset:number){
 if(audioPlayer.value)seekAudio(audioPlayer.value.currentTime+offset);
}
function handlePlaybackKey(event:KeyboardEvent){
 const audio=audioPlayer.value;
 if(!audio||audio.error||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const target=event.target;
 if(target instanceof Element&&target!==audio&&target.closest('input,textarea,select,button,a[href],summary,[contenteditable]'))return;
 if(event.key===' '){
  event.preventDefault();
  if(event.repeat)return;
  toggleAudio();
 }else if((event.key==='ArrowLeft'||event.key==='ArrowRight')&&Number.isFinite(audio.duration)){
  event.preventDefault();
  skipAudio(event.key==='ArrowLeft'?-skipSeconds:skipSeconds);
 }
}
const answerEl=ref<HTMLInputElement>();
const pending=ref<{requestId:string;version:number;start?:number;end?:number;answer?:string}>();
const current=computed(()=>queue.value[position.value]);
const dateFormat=new Intl.DateTimeFormat('fr-CA',{dateStyle:'medium'});
const today=()=>new Date();
async function request<T>(path:string,body?:object):Promise<T>{
 const res=await fetch('/api'+path,{...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),cache:'no-store'});
 const json=await res.json();
 if(!res.ok){
  if(res.status===401&&signedIn.value){signedIn.value=false;view.value='login';clearExercise();clearSearch();writingHistory.value=undefined;}
  throw new Error(json.error??'Une erreur est survenue.');
 }
 return json as T;
}
async function work(fn:()=>Promise<void>){
 if(busy.value)return;
 busy.value=true;error.value='';
 try{await fn();}catch(e){error.value=e instanceof TypeError?'Connexion interrompue. Réessaie.':e instanceof Error?e.message:'Une erreur est survenue.';}finally{busy.value=false;}
}
function clearSelection(){selection.value=undefined;anchor.value=undefined;selectionEnd.value=undefined;}
function clearExercise(){prompt.value=undefined;stage.value=undefined;pending.value=undefined;fix.value='';chosen.value=[];mediaError.value=false;reviewingQuestion.value=false;clearSelection();}
async function toggleQuestionReview(){
 if(stage.value?.stage!=='done')return;
 reviewingQuestion.value=!reviewingQuestion.value;
 await nextTick();exerciseHeading.value?.focus();
}
function home(){if(busy.value)return; clearExercise();error.value='';view.value='home';}
async function authenticate(){await work(async()=>{
 try {await request('/login',{username:username.value,password:password.value});signedIn.value=true;view.value='home';}
 finally{password.value='';}
});}
async function signOut(){await work(async()=>{await request('/logout',{});signedIn.value=false;clearExercise();clearSearch();writingHistory.value=undefined;view.value='login';});}
function clearSearch(){searchText.value='';searchPage.value=undefined;searchPractice.value=false;}
async function showSearch(){
 if(busy.value)return;
 clearExercise();searchPractice.value=false;error.value='';view.value='search';
 await nextTick();searchInput.value?.focus();
}
async function loadSearch(page:number){
 const params=new URLSearchParams({q:searchText.value.trim(),page:String(page)});
 searchPage.value=await request<DrillSearchPage>('/drills/search?'+params);
}
async function findDrills(page=1){
 if(!searchText.value.trim())return;
 await work(()=>loadSearch(page));
}
async function openSearchResult(result:DrillSearchResult){await work(async()=>{
 const p=await request<Prompt>('/attempts',{drillId:result.id});
 clearExercise();queue.value=[result];position.value=0;searchPractice.value=true;
 prompt.value=p;stage.value=p;view.value='practice';
 await nextTick();exerciseHeading.value?.focus();
});}
async function showTopics(){await work(async()=>{topics.value=(await request<{topics:Topic[]}>('/topics'+query())).topics;clearExercise();view.value='topics';});}
async function showWriting(){if(view.value==='writing')return;await work(async()=>{[writing.value,writingHistory.value]=await Promise.all([request<{available:boolean;topics:WritingTopic[]}>('/writing'),request<WritingHistory>('/writing/history')]);clearExercise();view.value='writing';});}
async function getWritingHistory(page:number){await work(async()=>{writingHistory.value=await request<WritingHistory>('/writing/history?page='+page);});}
async function gradeWriting(input:WritingSubmission){
 let record:WritingRecord|undefined;
 await work(async()=>{record=(await request<{record:WritingRecord}>('/writing/correct',input)).record;});
 return record;
}
async function getWritingThread(id:string){let rows:WritingRecord[]|undefined;await work(async()=>{rows=(await request<{versions:WritingRecord[]}>('/writing/threads/'+encodeURIComponent(id))).versions;});return rows;}
async function pairWriting(a:string,b:string){let mock:PublicMock|undefined;await work(async()=>{mock=(await request<{mock:PublicMock}>('/writing/mocks',{a,b})).mock;});return mock;}
async function showProgress(){await work(async()=>{stats.value=await request<Progress>('/progress');clearExercise();view.value='progress';});}
async function start(skill?:string){await work(async()=>{
 queue.value=(await request<{items:QueueItem[]}>('/queue'+query(skill))).items;
 searchPractice.value=false;position.value=0;view.value='practice';await openCurrent();
});}
async function openCurrent(){
 clearExercise();if(!current.value)return;
 const p=await request<Prompt>('/attempts',{drillId:current.value.id});prompt.value=p;stage.value=p;
}
async function advance(hide=false){await work(async()=>{
 if(hide&&current.value)await request('/drills/'+encodeURIComponent(current.value.id)+'/hide',{});
 if(searchPractice.value){
  if(hide){
   const page=searchPage.value?.page??1;
   searchPage.value=undefined;
   try{await loadSearch(page);}finally{if(signedIn.value){clearExercise();view.value='search';searchPractice.value=false;}}
  }else{clearExercise();view.value='search';searchPractice.value=false;}
  await nextTick();searchInput.value?.focus();
  return;
 }
 position.value++;await openCurrent();
});}
function select(i:number){
 if(!prompt.value||busy.value||pending.value)return;
 if(anchor.value===undefined||selectionEnd.value!==undefined) {anchor.value=i;selectionEnd.value=undefined;} else selectionEnd.value=i;
 const lo=Math.min(anchor.value,i),hi=Math.max(anchor.value,i);
 selection.value={start:prompt.value.tokens[lo].start,end:prompt.value.tokens[hi].end};
}
function isSelected(span:Span){return !!selection.value && span.start>=selection.value.start&&span.end<=selection.value.end;}
async function submit(input?:Span|{answer:string}){
 await work(async()=>{
  if(!prompt.value||!stage.value)return;
  if(!pending.value){if(!input)return;pending.value={requestId:requestId(),version:stage.value.version,...input};}
  const previous=stage.value.stage;
  stage.value=await request<State>('/attempts/'+prompt.value.id+'/submit',pending.value);
  pending.value=undefined;
  clearSelection();
  if(stage.value.stage==='fix'&&previous==='spot')fix.value='';
  if(stage.value.stage==='fix'){await nextTick();answerEl.value?.focus();}
 });
}
onMounted(async()=>{
 window.addEventListener('keydown',handlePlaybackKey);
 await work(async()=>{signedIn.value=(await request<{authenticated:boolean}>('/session')).authenticated;});
 view.value=signedIn.value?'home':'login';
});
onUnmounted(()=>window.removeEventListener('keydown',handlePlaybackKey));
</script>

<template>
 <header class="top"><div class="shell top-inner">
  <div class="brand"><span class="mark" aria-hidden="true">é</span><span>Atelier de français<small>PRATIQUE PERSONNELLE</small></span></div>
  <nav v-if="signedIn" aria-label="Navigation principale">
   <button class="quiet" :disabled="busy" @click="home">Accueil</button>
   <button class="quiet" :disabled="busy" @click="showSearch">Rechercher</button>
   <button class="quiet" :disabled="busy" @click="showWriting">Expression écrite</button>
   <button class="quiet" :disabled="busy" @click="showProgress">Progression</button>
   <button class="quiet logout" :disabled="busy" @click="signOut">Se déconnecter</button>
  </nav>
 </div></header>
 <main class="shell main">
  <p v-if="error" role="alert" class="alert">{{ error }}</p>
  <p v-if="view==='loading'" role="status">Chargement…</p>
  <section v-else-if="view==='login'" class="panel login">
   <p class="eyebrow">ESPACE PRIVÉ</p><h1>Bienvenue à l’atelier.</h1><p class="muted">Connecte-toi pour retrouver tes exercices et tes progrès.</p>
   <form class="stack" @submit.prevent="authenticate">
    <label>Nom d’utilisateur<input v-model="username" autocomplete="username" required maxlength="80"></label>
    <label>Mot de passe<input v-model="password" type="password" autocomplete="current-password" required maxlength="256"></label>
    <button class="primary" :disabled="busy">Se connecter</button>
   </form>
  </section>
  <section v-else-if="view==='home'" class="panel hero">
   <p class="eyebrow">REPÉRER · CORRIGER · RETENIR</p><h1>Un peu de français ?</h1>
   <p class="lede">Repère l’erreur, propose une correction, puis reviens sur les points difficiles dans une autre phrase.</p>
   <label class="format">Type d’exercice<select v-model="format" :disabled="busy"><option value="">Tous les types</option><option v-for="(title,key) in formatLabels" :key="key" :value="key">{{ title }}</option></select></label>
   <div class="actions"><button class="primary" :disabled="busy" @click="start()">Commencer</button><button :disabled="busy" @click="showTopics">Choisir un thème</button></div>
   <p class="muted detail">La séance mélange les révisions à faire et les nouveaux exercices disponibles.</p>
  </section>
  <section v-else-if="view==='topics'" class="panel">
   <p class="eyebrow">PRATIQUE CIBLÉE</p><h1>Choisir un thème</h1>
   <label class="format">Type d’exercice<select v-model="format" :disabled="busy" @change="showTopics"><option value="">Tous les types</option><option v-for="(title,key) in formatLabels" :key="key" :value="key">{{ title }}</option></select></label>
   <p v-if="!topics.length" class="muted">Aucun thème disponible pour ce type d’exercice.</p>
   <div class="topics"><button v-for="topic in topics" :key="topic.skill" class="topic" :disabled="busy" @click="start(topic.skill)"><span>{{ topic.label }}</span><small>{{ topic.count }}</small></button></div>
  </section>
  <section v-else-if="view==='search'" class="panel">
   <p class="eyebrow">PRATIQUE CIBLÉE</p><h1>Rechercher des exercices</h1>
   <form role="search" class="stack drill-search-form" @submit.prevent="findDrills()">
    <label>Mots-clés<input ref="searchInput" v-model="searchText" type="search" maxlength="120" placeholder="Ex. : passé composé" :readonly="busy" @input="searchPage=undefined"></label>
    <button class="primary" :disabled="busy||!searchText.trim()">Rechercher</button>
   </form>
   <p v-if="busy" role="status">Chargement…</p>
   <template v-if="searchPage">
    <p role="status" class="muted">{{ searchPage.total===0?'Aucun exercice trouvé. Essaie d’autres mots-clés.':searchPage.total===1?'1 exercice trouvé':`${searchPage.total} exercices trouvés` }}</p>
    <ul v-if="searchPage.items.length" class="drill-search-results">
     <li v-for="result in searchPage.items" :key="result.id">
      <button type="button" class="drill-search-result" :disabled="busy" @click="openSearchResult(result)">
       <small>{{ formatLabels[result.type] }} · {{ result.label }}</small>
       <span>{{ result.prompt }}</span>
       <small v-for="(question,index) in result.questions" :key="index">{{ question }}</small>
      </button>
     </li>
    </ul>
    <nav v-if="searchPage.pages>1" class="actions" aria-label="Pages de résultats">
     <button :disabled="busy||searchPage.page===1" @click="findDrills(searchPage.page-1)">Précédente</button>
     <span>Page {{ searchPage.page }} / {{ searchPage.pages }}</span>
     <button :disabled="busy||searchPage.page===searchPage.pages" @click="findDrills(searchPage.page+1)">Suivante</button>
    </nav>
   </template>
  </section>
  <section v-else-if="view==='practice'" class="panel">
   <template v-if="prompt && stage">
    <div class="heading-row"><p class="eyebrow">{{ current?.label }}</p><span class="count">{{ position+1 }} / {{ queue.length }}</span></div>
    <template v-if="prompt.listening||prompt.reading">
     <h1 ref="exerciseHeading" tabindex="-1">{{ stage.stage==='done'&&!reviewingQuestion?'Correction':prompt.reading?'Compréhension écrite':'Compréhension orale' }}</h1>
     <p>{{ prompt.prompt }}</p>
     <blockquote v-if="prompt.reading" class="reading-document" aria-label="Document à lire">{{ prompt.reading.document }}</blockquote>
     <div v-else-if="prompt.listening&&!mediaError" class="listening-player-bar">
      <audio ref="audioPlayer" :src="prompt.listening.audio" preload="metadata" @loadedmetadata="syncAudio" @durationchange="syncAudio" @emptied="syncAudio" @timeupdate="syncAudio" @play="syncAudio" @pause="syncAudio" @ended="syncAudio" @error="syncAudio($event);mediaError=true"></audio>
      <div class="listening-player" role="group" aria-label="Extrait à écouter" aria-keyshortcuts="Space ArrowLeft ArrowRight">
       <div class="listening-transport">
        <button type="button" :disabled="!audioDuration" :aria-label="`Reculer de ${skipSeconds} secondes`" @click="skipAudio(-skipSeconds)">−{{ skipSeconds }} s</button>
        <button type="button" class="primary" :aria-label="audioPlaying?'Pause':'Lire'" @click="toggleAudio">{{ audioPlaying?'Pause':'Lire' }}</button>
        <button type="button" :disabled="!audioDuration" :aria-label="`Avancer de ${skipSeconds} secondes`" @click="skipAudio(skipSeconds)">+{{ skipSeconds }} s</button>
       </div>
       <div class="listening-timeline">
        <span aria-hidden="true">{{ formatAudioTime(audioTime) }}</span>
        <input type="range" aria-label="Position de lecture" :aria-valuetext="`${formatAudioTime(audioTime)} / ${formatAudioTime(audioDuration)}`" min="0" :max="audioDuration" step="any" :value="audioTime" :disabled="!audioDuration" @input="seekAudio(($event.target as HTMLInputElement).valueAsNumber)">
        <span aria-hidden="true">{{ formatAudioTime(audioDuration) }}</span>
       </div>
      </div>
     </div>
     <p v-else-if="prompt.listening" role="alert">Impossible de charger l’extrait. Tu peux <button type="button" @click="mediaError=false">réessayer</button>.</p>
     <form v-if="stage.stage==='fix'||reviewingQuestion" class="stack" @submit.prevent="stage.stage==='fix'&&submit({answer:chosen.join(',')})">
      <fieldset v-for="(question,i) in questions" :key="i" class="listening-question" :disabled="busy||!!pending||reviewingQuestion">
       <legend>{{ question.prompt }}</legend>
       <img v-if="question.image" class="listening-stimulus" :src="question.image" alt="Image de la question">
       <div class="listening-options" :class="{'listening-images':!!question.choices[0].image}">
        <label v-for="(option,j) in question.choices" :key="j" class="listening-option">
         <span><input v-model="chosen[i]" type="radio" :name="'listening-'+i" :value="j"> {{ 'ABCDE'[j] }}<span v-if="!option.image">. {{ option.label }}</span></span>
         <img v-if="option.image" :src="option.image" :alt="option.label">
        </label>
       </div>
      </fieldset>
      <div v-if="!reviewingQuestion" class="actions"><button v-if="pending" type="button" class="primary" :disabled="busy" @click="submit()">Renvoyer les mêmes réponses</button><button v-else class="primary" :disabled="busy||!ready||mediaError">Valider les réponses</button></div>
     </form>
     <template v-else>
      <p role="status" class="feedback">{{ stage.message }}</p>
      <ol class="listening-results"><li v-for="(result,i) in (stage.readingResults??stage.listeningResults)" :key="i"><strong>{{ result.prompt }}</strong><p>{{ result.selected===result.correct?'Bonne réponse':'Réponse incorrecte' }}. Tu as choisi {{ 'ABCDE'[result.selected] }}. Réponse : {{ 'ABCDE'[result.correct] }}. {{ result.answer }}</p><p v-if="'evidence' in result"><strong>Indice dans le texte :</strong> « {{ result.evidence }} »</p><p>{{ result.explanation }}</p></li></ol>
      <details v-if="prompt.listening" class="listening-transcript"><summary>Transcription</summary><p>{{ stage.transcript }}</p></details>
     </template>
    </template>
    <template v-else>
    <h1 ref="exerciseHeading" tabindex="-1">{{ reviewingQuestion?'Question':stage.stage==='spot'?'Repère l’erreur':stage.stage==='fix'?(prompt.type==='conjugation'?'Conjugue le verbe':prompt.type==='fill-blank'?'Complète la phrase':'Corrige le passage'):'À retenir' }}</h1>
    <p v-if="prompt.context" class="context">{{ prompt.context }}</p>
    <p v-if="stage.stage==='spot'" class="muted">Sélectionne un mot, ou le premier et le dernier mot d’un passage.</p>
    <div v-if="stage.stage==='spot'" role="group" aria-label="Phrase à corriger" class="sentence selectable">
     <template v-for="(token,i) in prompt.tokens" :key="token.start"><span>{{ prompt.prompt.slice(prompt.tokens[i-1]?.end ?? 0,token.start) }}</span><button class="word" type="button" :aria-pressed="isSelected(token)" :disabled="busy||!!pending" @click="select(i)">{{ token.text }}</button></template><span>{{ prompt.prompt.slice(prompt.tokens.at(-1)?.end??0) }}</span>
    </div>
    <p v-else-if="stage.target && stage.stage==='fix'" class="sentence">{{ prompt.prompt.slice(0,stage.target.start) }}<mark>{{ prompt.prompt.slice(stage.target.start,stage.target.end) }}</mark>{{ prompt.prompt.slice(stage.target.end) }}</p>
    <p v-else-if="reviewingQuestion && prompt.type==='spot-and-correct'" class="sentence">{{ prompt.prompt }}</p>
    <template v-else-if="stage.stage==='fix'||reviewingQuestion">
     <p v-if="prompt.type==='conjugation'" class="verb-cue"><strong>{{ prompt.infinitive }}</strong> · {{ prompt.tense }}</p>
     <p class="sentence">{{ prompt.prompt.split('___')[0] }}<mark aria-label="à compléter">___</mark>{{ prompt.prompt.split('___')[1] }}</p>
    </template>
    <template v-if="!reviewingQuestion">
    <div v-if="stage.message || stage.hint" role="status" class="feedback"><strong v-if="stage.message">{{ stage.message }}</strong><p v-if="stage.hint">{{ stage.hint }}</p></div>
    <div v-if="pending" class="actions"><button class="primary" :disabled="busy" @click="submit()">Renvoyer la même réponse</button></div>
    <div v-else-if="stage.stage==='spot'" class="actions">
     <button class="primary" :disabled="busy||!selection" @click="submit(selection)">Valider le repérage</button><button :disabled="busy||!selection" @click="clearSelection">Effacer la sélection</button>
    </div>
    <form v-else-if="stage.stage==='fix'" class="stack" @submit.prevent="submit({answer:fix})">
     <label>{{ prompt.type==='spot-and-correct'?'Ta correction':prompt.type==='conjugation'?'Verbe conjugué':'Ta réponse' }}<input ref="answerEl" v-model="fix" maxlength="600" :placeholder="prompt.type==='spot-and-correct'?'Le passage corrigé ou la phrase entière':'Complète le blanc'" spellcheck="false" autocomplete="off" :disabled="busy"></label>
     <div class="actions"><button class="primary" :disabled="busy||!fix.trim()">{{ prompt.type==='spot-and-correct'?'Valider la correction':'Valider la réponse' }}</button><button v-if="prompt.type==='spot-and-correct'" type="button" :disabled="busy" @click="submit({answer:''})">Supprimer le passage</button></div>
    </form>
    <template v-else><p class="sentence success">{{ stage.corrected }}</p><p>{{ stage.explanation }}</p></template>
    </template>
    </template>
    <div v-if="stage.stage==='done'" class="actions">
     <button type="button" :class="{primary:reviewingQuestion}" :disabled="busy" @click="toggleQuestionReview">{{ reviewingQuestion?'Revoir la correction':'Retour à la question' }}</button>
     <button v-if="!reviewingQuestion" type="button" class="primary" :disabled="busy" @click="advance()">{{ searchPractice?'Retour aux résultats':position+1<queue.length?'Exercice suivant':'Terminer' }}</button>
    </div>
    <div v-else class="foot-actions"><button class="quiet" :disabled="busy" @click="advance()">{{ searchPractice?'Retour aux résultats':'Passer' }}</button><button class="quiet" :disabled="busy" @click="advance(true)">Masquer cet exercice</button></div>
   </template>
   <template v-else-if="current"><h1>Préparation de l’exercice</h1><button :disabled="busy" @click="work(openCurrent)">Réessayer</button></template>
   <template v-else><p class="eyebrow">SÉANCE</p><h1>{{ queue.length?'Séance terminée':'Aucun exercice disponible' }}</h1><p class="muted">{{ queue.length?'Retrouve les résultats dans ta progression.':'Essaie un thème ou reviens quand une révision sera prête.' }}</p><div class="actions"><button class="primary" :disabled="busy" @click="showProgress">Voir ma progression</button><button :disabled="busy" @click="home">Retour à l’accueil</button></div></template>
  </section>
  <Writing v-else-if="view==='writing'&&writingHistory" :available="writing.available" :topics="writing.topics" :busy="busy" :summary="writingHistory" :grade="gradeWriting" :reload="getWritingHistory" :thread="getWritingThread" :pair="pairWriting" />
  <section v-else class="panel">
   <p class="eyebrow">HISTORIQUE PERSONNEL</p><h1>Progression</h1>
   <p v-if="!stats.skills.some(s=>s.attempts)" class="muted">Aucun résultat pour l’instant. Termine un exercice pour commencer.</p>
   <div class="topics"><article v-for="s in stats.skills" :key="s.skill" class="skill"><h2>{{ s.label }}</h2><template v-if="s.attempts"><p><template v-if="s.spotAttempts">Repéré du premier coup : {{ s.spotFirst }}/{{ s.spotAttempts }}<br></template>Réponse juste du premier coup : {{ s.fixFirst }}/{{ s.attempts }}<br>Exercice réussi sans aide : {{ s.independent }}/{{ s.attempts }}</p><p class="muted"><template v-if="s.dueAt">{{ new Date(s.dueAt)<=today()?'À revoir maintenant':'À revoir le '+dateFormat.format(new Date(s.dueAt)) }}</template></p></template><p v-else class="muted">Pas encore pratiqué</p></article></div>
   <h2 class="section-heading">Erreurs récentes</h2><p v-if="!stats.recent.length" class="muted">Aucune erreur enregistrée.</p>
   <article v-for="(r,i) in stats.recent" :key="i" class="mistake"><small>{{ r.label }} · {{ dateFormat.format(new Date(r.at)) }}</small><h3>{{ r.prompt }}</h3><p>{{ r.answer }}</p><p><strong>{{ r.corrected }}</strong></p><p>{{ r.explanation }}</p><p class="muted"><template v-if="r.spot">Repérage : {{ r.spot }} · Correction : </template><template v-else>Réponse : </template>{{ r.fix }}</p></article>
  </section>
 </main>
</template>
