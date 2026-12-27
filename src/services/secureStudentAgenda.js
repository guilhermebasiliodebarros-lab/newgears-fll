import {collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,where,writeBatch} from 'firebase/firestore';
import {normalizeEventRecord} from '../utils/workspaceRecords.js';
const storeDefault={collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,where,writeBatch};
function projectEvent(raw,seasonId){
 const e=normalizeEventRecord(raw);
 const str=(value,max)=>String(value||'').slice(0,max);
 return {seasonId,active:true,title:str(e.title,200),date:str(e.date,10),time:str(e.time,5),type:str(e.type,80),priority:str(e.priority,40),status:str(e.status,50),location:str(e.location,300),description:str(e.description,3000),author:'Equipe'};
}
export function subscribeStudentAgenda({db,seasonId,onData,onError,store=storeDefault}){
 return store.onSnapshot(store.query(store.collection(db,'studentAgenda',seasonId,'events'),store.where('active','==',true)),snapshot=>onData(snapshot.docs.map(item=>normalizeEventRecord({...item.data(),id:item.id}))),onError);
}
export async function syncStudentAgenda({db,seasonId,events,store=storeDefault}){
 const w=(await store.getDocFromServer(store.doc(db,'settings','workspace_season'))).data();
 if(w?.studentProjectionVersion!==1||w.activeSeasonId!==seasonId||w.transitionLock)return;
 const existing=await store.getDocsFromServer(store.collection(db,'studentAgenda',seasonId,'events'));
 const previous=new Map(existing.docs.map(item=>[item.id,item.data()]));
 const next=new Map(events.filter(e=>e.seasonId===seasonId&&e.id).map(e=>[e.id,projectEvent(e,seasonId)]));
 const changes=[];
 for(const [id,event] of next){const old=previous.get(id);if(!old||Object.keys(old).length!==Object.keys(event).length||Object.keys(event).some(key=>old[key]!==event[key]))changes.push([id,event]);}
 for(const [id,event] of previous)if(event.active&&!next.has(id))changes.push([id,{...event,active:false}]);
 for(let i=0;i<changes.length;i+=100){const batch=store.writeBatch(db);for(const [id,d] of changes.slice(i,i+100))batch.set(store.doc(db,'studentAgenda',seasonId,'events',id),d);await batch.commit();}
}
