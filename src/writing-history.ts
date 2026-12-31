import type {Db} from 'mongodb';
import {estimateBand} from './writing.ts';
import type {WritingFeedback,WritingTopic,WritingBand} from './writing.ts';

export type WritingVersion={_id:string;threadId:string;version:number;at:Date;topic:WritingTopic;draft:string;feedback:WritingFeedback;rubric:string};
type MockSource={threadId:string;version:number;title:string};
export type WritingMock={_id:string;a:string;b:string;sourceA:MockSource;sourceB:MockSource;score:number;level:WritingBand;at:Date;rubric:string};
export function writingCollections(db:Db){return {versions:db.collection<WritingVersion>('writing_versions'),mocks:db.collection<WritingMock>('writing_mocks')};}
export function writingMeta(row:WritingVersion){
 return {id:row._id,threadId:row.threadId,version:row.version,topicId:row.topic.id,title:row.topic.title,section:row.topic.section,level:estimateBand(row.feedback.practiceMark),at:row.at.toISOString(),rubric:row.rubric};
}
export function presentVersion(row:WritingVersion){
 const {practiceMark:mark,...feedback}=row.feedback;
 return {...writingMeta(row),level:estimateBand(mark),prompt:row.topic,draft:row.draft,feedback};
}
export type WritingRecord=ReturnType<typeof presentVersion>;
export type WritingMeta=ReturnType<typeof writingMeta>;
export type PublicMock=Omit<WritingMock,'_id'|'at'>&{id:string;at:string};
export const presentMock=({_id,at,...row}:WritingMock):PublicMock=>({...row,id:_id,at:at.toISOString()});
export type WritingHistory={
 items:WritingMeta[];attempted:string[];page:number;more:boolean;firstCount:number;revisionCount:number;
 categories:{category:string;count:number}[];trend:WritingMeta[];mocks:PublicMock[];
 recent:{id:string;threadId:string;version:number;category:string;quote:string;replacement:string}[];
};
