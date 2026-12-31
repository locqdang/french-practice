import assert from 'node:assert/strict';
import test from 'node:test';
import {estimateBand,pairedEstimate,writingTopics,parseWritingSubmission} from '../src/writing.ts';

test('14 original prompts split evenly, with stable unique IDs',()=>{
 assert.equal(writingTopics.length,14);
 assert.equal(new Set(writingTopics.map(t=>t.id)).size,14);
 for(const s of ['A','B'])assert.equal(writingTopics.filter(t=>t.section===s).length,7);
});
test('practice score conversion and paired boundaries',()=>{
 for(const [score,level] of [[0,'<A1'],[99,'<A1'],[100,'A1'],[199,'A1'],[200,'A2'],[300,'B1'],[400,'B2'],[500,'C1'],[600,'C2'],[699,'C2']] as const)assert.equal(estimateBand(score),level);
 assert.deepEqual(pairedEstimate(389,410),{score:400,level:'B2'});
 assert.throws(()=>pairedEstimate(700,400));
});
test('submission requires valid retry key and a full version pointer',()=>{
 const p={topicId:'section-a-chien',draft:'  Les passagers était surpris.\n\n'};
 const requestId='4d01c30a-a350-4f4e-85f2-11c85d12b7e5';
 assert.equal(parseWritingSubmission(p),undefined);
 assert.equal(parseWritingSubmission({...p,requestId,threadId:requestId}),undefined);
 assert.equal(parseWritingSubmission({...p,requestId,threadId:requestId,baseVersion:1})?.draft,p.draft);
});
