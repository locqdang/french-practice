<script setup lang="ts">
import {computed,nextTick,ref} from 'vue';
import {requestId} from './request-id.ts';
import type {WritingSubmission,WritingTopic} from '../src/writing.ts';
import type {PublicMock,WritingHistory,WritingMeta,WritingRecord} from '../src/writing-history.ts';
defineOptions({name:'TefWriting'});
const props=defineProps<{available:boolean;topics:WritingTopic[];busy:boolean;summary:WritingHistory;grade:(input:WritingSubmission)=>Promise<WritingRecord|undefined>;reload:(page:number)=>Promise<void>;thread:(id:string)=>Promise<WritingRecord[]|undefined>;pair:(a:string,b:string)=>Promise<PublicMock|undefined>}>();
const mode=ref<'edit'|'history'>('edit'), topicId=ref(props.topics[0]?.id??''), draft=ref(''), result=ref<WritingRecord>(), heading=ref<HTMLElement>();
const threadRows=ref<WritingRecord[]>([]), base=ref<WritingRecord>(), selectedA=ref<WritingMeta>(),selectedB=ref<WritingMeta>(),mock=ref<PublicMock>();
const pending=ref<{signature:string;id:string}>();
const topic=computed(()=>base.value?.prompt??props.topics.find(t=>t.id===topicId.value));
const words=computed(()=>draft.value.trim().split(/\s+/).filter(s=>/[\p{L}\p{N}]/u.test(s)).length);
const timestamp=(at:string)=>new Date(at).toLocaleString('fr-CA');
function newDraft(){base.value=undefined;draft.value='';result.value=undefined;threadRows.value=[];pending.value=undefined;mode.value='edit';}
async function submit(){
 if(!props.available||props.busy||!draft.value.trim()||!topic.value)return;
 const fields={topicId:topic.value.id,draft:draft.value,...(base.value?{threadId:base.value.threadId,baseVersion:base.value.version}:{})};
 const signature=JSON.stringify(fields);
 if(pending.value?.signature!==signature)pending.value={signature,id:requestId()};
 const saved=await props.grade({...fields,requestId:pending.value.id});
 if(!saved)return;
 result.value=saved;base.value=saved;pending.value=undefined;
 await props.reload(props.summary.page);
 await nextTick();heading.value?.focus();
}
async function openThread(id:string,version?:number){
 const rows=await props.thread(id);if(!rows?.length)return;
 threadRows.value=rows;result.value=rows.find(row=>row.version===version)??rows.at(-1);
 await nextTick();heading.value?.focus();
}
function revise(){
 const head=threadRows.value.at(-1);if(!head)return;
 base.value=head;topicId.value=head.topicId;draft.value=head.draft;result.value=head;pending.value=undefined;mode.value='edit';
}
function toggleMode(){mode.value=mode.value==='edit'?'history':'edit';result.value=mode.value==='edit'?base.value:undefined;threadRows.value=[];}
function selectPair(row:WritingMeta){if(row.section==='A')selectedA.value=row;else selectedB.value=row;mock.value=undefined;}
async function makePair(){if(!selectedA.value||!selectedB.value)return;mock.value=await props.pair(selectedA.value.id,selectedB.value.id);if(mock.value)await props.reload(props.summary.page);}
</script>

<template>
 <section class="panel writing">
  <p class="eyebrow">ENTRAÎNEMENT · TEF CANADA</p>
  <h1>Expression écrite</h1>
  <div class="actions"><button type="button" :disabled="busy" @click="toggleMode">{{ mode==='edit'?'Historique et progression':'Retour au texte' }}</button></div>
  <form v-if="mode==='edit'" class="stack" @submit.prevent="submit">
   <label>Sujet<select v-model="topicId" :disabled="busy||!!base"><optgroup v-for="section in ['A','B']" :key="section" :label="'Section '+section"><option v-for="item in topics.filter(t=>t.section===section)" :key="item.id" :value="item.id">{{ item.title }}{{ summary.attempted.includes(item.id)?' (déjà traité)':'' }}</option></optgroup></select></label>
   <div v-if="topic" class="writing-prompt"><p>{{ topic.instruction }}</p><blockquote>{{ topic.stimulus }}</blockquote></div>
   <p v-if="base" class="muted">Révision de la version {{ base.version }}. Les versions précédentes restent dans l’historique.</p>
   <label>Ton texte<textarea v-model="draft" rows="10" maxlength="6000" required :readonly="busy" aria-describedby="word-count writing-privacy" spellcheck="false"></textarea></label>
   <p id="word-count" class="muted">{{ words }} {{ words===1?'mot':'mots' }}<span v-if="topic"> · Objectif : au moins {{ topic.minimum }} mots</span></p>
   <p id="writing-privacy" class="muted">Le bouton envoie ton texte à OpenAI (Codex). Après correction, le texte complet et le retour sont conservés dans l’historique privé de l’atelier. N’inclus pas de renseignements sensibles.</p>
   <p v-if="!available" class="muted">La correction Codex n’est pas configurée sur ce serveur.</p>
   <div class="actions"><button class="primary" :disabled="busy||!available||!draft.trim()||draft===base?.draft">Faire corriger</button><button v-if="base" type="button" :disabled="busy" @click="newDraft">Nouveau brouillon</button></div>
   <p v-if="busy" role="status">Traitement en cours…</p>
  </form>
  <template v-else>
   <h2>Progression en écriture</h2>
   <p>{{ summary.firstCount }} {{ summary.firstCount===1?'premier essai':'premiers essais' }} · {{ summary.revisionCount }} {{ summary.revisionCount===1?'révision':'révisions' }}</p>
   <template v-for="section in ['A','B']" :key="section">
    <p><strong>Section {{ section }} :</strong> {{ summary.trend.filter(r=>r.section===section).slice().reverse().map(r=>r.level).join(' → ') || 'Aucun premier essai' }}</p>
   </template>
   <p class="muted">Jusqu’à six premiers essais par section, du plus ancien au plus récent. Les révisions ne changent pas cette série.</p>
   <h3>Erreurs récurrentes sur les premiers essais</h3>
   <ul v-if="summary.categories.length"><li v-for="c in summary.categories" :key="c.category">{{ c.category }} : {{ c.count }}</li></ul><p v-else>Aucune correction classée.</p>
   <details v-if="summary.recent.length"><summary>Corrections récentes</summary><ul><li v-for="(c,i) in summary.recent" :key="c.id+'-'+i">{{ c.category }} : <s>{{ c.quote }}</s> → {{ c.replacement||'À supprimer' }} (V{{ c.version }})</li></ul></details>
   <h3>Bilan A + B</h3>
   <p>Choisis une version de chaque section dans l’historique. L’estimation A+B donne le même poids aux deux textes. Ce n’est pas le calcul officiel du TEF.</p>
   <p>Section A : {{ selectedA ? selectedA.title+' · V'+selectedA.version : 'Non sélectionnée' }}<br>Section B : {{ selectedB ? selectedB.title+' · V'+selectedB.version : 'Non sélectionnée' }}</p>
   <button type="button" :disabled="busy||!selectedA||!selectedB" @click="makePair">Calculer le score A + B</button>
   <p v-if="mock" role="status">Score d’entraînement estimé : {{ mock.score }} / 699 · {{ mock.level }}</p>
   <details v-if="summary.mocks.length"><summary>Bilans enregistrés</summary><ul><li v-for="m in summary.mocks" :key="m.id">{{ timestamp(m.at) }} · {{ m.score }} / 699 · {{ m.level }}<div class="actions"><button v-for="src in [m.sourceA,m.sourceB]" :key="src.threadId" type="button" :disabled="busy" @click="openThread(src.threadId,src.version)">{{ src.title }} · V{{ src.version }}</button></div></li></ul></details>
   <h3>Versions enregistrées</h3>
   <ul v-if="summary.items.length"><li v-for="row in summary.items" :key="row.id"><div class="actions"><button type="button" :disabled="busy" @click="openThread(row.threadId,row.version)">{{ row.title }} · V{{ row.version }} · {{ row.level }}</button><button type="button" :disabled="busy" @click="selectPair(row)">Choisir pour {{ row.section }}</button></div><small>{{ timestamp(row.at) }}</small></li></ul><p v-else>Aucun texte corrigé pour l’instant.</p>
   <div v-if="summary.page||summary.more" class="actions"><button type="button" :disabled="busy||!summary.page" @click="reload(summary.page-1)">Versions plus récentes</button><button type="button" :disabled="busy||!summary.more" @click="reload(summary.page+1)">Versions plus anciennes</button></div>
   <div v-if="threadRows.length" class="actions"><button v-for="row in threadRows" :key="row.id" type="button" :disabled="busy" :aria-pressed="result?.id===row.id" @click="result=row">Voir V{{ row.version }}</button><button type="button" :disabled="busy" @click="revise">Réviser la dernière version</button></div>
  </template>
  <section v-if="result" class="writing-result">
   <h2 ref="heading" tabindex="-1">Retour sur ton texte</h2>
   <p><strong>Niveau d’écriture estimé : {{ result.level }}</strong> · Version {{ result.version }}</p>
   <p class="muted">Retour d’entraînement, pas un résultat officiel du TEF Canada. Le score sur 699 est réservé au bilan A + B.</p>
   <div v-if="mode==='history'"><h3>{{ result.title }} · Texte de la version {{ result.version }}</h3><p>{{ result.prompt.instruction }}</p><blockquote>{{ result.prompt.stimulus }}</blockquote><p class="saved-draft">{{ result.draft }}</p></div>
   <h3>Respect de la consigne</h3><p>{{ result.feedback.task }}</p>
   <h3>Point fort</h3><p>{{ result.feedback.strength }}</p>
   <h3>Organisation</h3><p>{{ result.feedback.organization }}</p>
   <h3>Développement et clarté</h3><p>{{ result.feedback.development }}</p>
   <h3>Maîtrise de la langue</h3><p>{{ result.feedback.language }}</p>
   <h3>Corrections</h3>
   <ul v-if="result.feedback.corrections.length"><li v-for="(item,i) in result.feedback.corrections" :key="i"><small>{{ item.category }}</small><br><s>{{ item.quote }}</s> → <strong>{{ item.replacement||'À supprimer' }}</strong><p>{{ item.reason }}</p></li></ul>
   <p v-else>Pas d’erreur relevée par la correction automatique.</p>
   <template v-if="result.feedback.style.length"><h3>Style : suggestions facultatives</h3><ul><li v-for="(item,i) in result.feedback.style" :key="i">{{ item }}</li></ul></template>
   <template v-if="result.feedback.priorities.length"><h3>Pour ton prochain texte</h3><ol><li v-for="(item,i) in result.feedback.priorities" :key="i">{{ item }}</li></ol></template>
  </section>
 </section>
</template>

<style scoped>
.writing textarea{width:100%;box-sizing:border-box;resize:vertical;font:inherit;padding:.75rem;border:1px solid #8c9593;border-radius:.5rem;background:white;color:#172527;line-height:1.5}
.writing{overflow-wrap:anywhere}.writing blockquote{margin:0;padding-inline-start:1rem;border-inline-start:.2rem solid currentColor;white-space:pre-line}
.writing-result{margin-top:2rem}.writing li{margin-bottom:.5rem}.writing-result li p{margin:.2rem 0}.writing-result s,.writing-result strong,.saved-draft{white-space:pre-wrap}
</style>
