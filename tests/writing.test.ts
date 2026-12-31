import assert from 'node:assert/strict';
import test from 'node:test';
import {parseDraft, verifyFeedback, writingTopics} from '../src/writing.ts';

test('writing draft limits and existing original section prompts',()=>{
 assert.deepEqual(writingTopics.slice(0,2).map(x=>x.section),['A','B']);
 const topicId=writingTopics[0].id;
 assert.deepEqual(parseDraft({topicId,draft:'  Les témoins sont arrivé.  '}),{topicId,draft:'Les témoins sont arrivé.'});
 for(const body of [{topicId,draft:' '},{topicId,draft:'a'.repeat(6001)},{topicId:'unknown',draft:'texte'},{topicId,draft:'texte',extra:1}]) assert.equal(parseDraft(body),undefined);
});

test('feedback rejects invented quotes and empty justifications',()=>{
 const draft='Les témoins sont arrivé.';
 const feedback={task:'Le récit continue le fait divers.',strength:'Le lieu est clair.',organization:'Une phrase.',development:'Peu de détails.',language:'Formulation simple.',practiceMark:280,corrections:[{quote:'sont arrivé',replacement:'sont arrivés',reason:'Le sujet est au pluriel.',category:'accord'}],style:[],priorities:['Vérifie les accords.']};
 assert.deepEqual(verifyFeedback(feedback,draft),feedback);
 assert.throws(()=>verifyFeedback({...feedback,corrections:[{...feedback.corrections[0],quote:'Ils arrivèrent'}]},draft));
 assert.throws(()=>verifyFeedback({...feedback,strength:' '},draft));
});
