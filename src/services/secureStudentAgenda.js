import {collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,where,writeBatch,runTransaction} from 'firebase/firestore';
import {normalizeEventRecord} from '../utils/workspaceRecords.js';
import {isTeamMemoryEvent} from '../utils/teamMemoryEvents.js';
const storeDefault={collection,doc,getDocFromServer,getDocsFromServer,onSnapshot,query,where,writeBatch,runTransaction};
function projectEvent(raw,seasonId){
 const e=normalizeEventRecord(raw);
 const str=(value,max)=>String(value||'').slice(0,max);
 return {seasonId,active:true,title:str(e.title,200),date:str(e.date,10),time:str(e.time,5),type:str(e.type,80),priority:str(e.priority,40),status:str(e.status,50),location:str(e.location,300),description:str(e.description,3000),author:'Equipe'};
}
export function subscribeStudentAgenda({db,seasonId,onData,onError,store=storeDefault}){
 return store.onSnapshot(store.query(store.collection(db,'studentAgenda',seasonId,'events'),store.where('active','==',true)),{includeMetadataChanges:true},snapshot=>onData(snapshot.docs.map(item=>normalizeEventRecord({...item.data(),id:item.id})),{fromCache:snapshot.metadata.fromCache,hasPendingWrites:snapshot.metadata.hasPendingWrites}),onError);
}
export async function syncStudentAgenda({db,seasonId,events,store=storeDefault}){
 const w=(await store.getDocFromServer(store.doc(db,'settings','workspace_season'))).data();
 if(w?.studentProjectionVersion!==1||w.activeSeasonId!==seasonId||w.transitionLock)return;
 const existing=await store.getDocsFromServer(store.collection(db,'studentAgenda',seasonId,'events'));
 const previous=new Map(existing.docs.map(item=>[item.id,item.data()]));
 const next=new Map(events.filter(e=>e.seasonId===seasonId&&e.id).map(e=>[e.id,projectEvent(e,seasonId)]));
 // Team memory records may be withdrawn from another device. Never recreate a
 // withdrawn note from an old listener snapshot; read the canonical record in
 // a transaction. Ordinary agenda records retain their existing batch sync.
 const teamMemory=new Set([...next,...previous].filter(([,event])=>isTeamMemoryEvent(event)).map(([id])=>id));
 for(const id of teamMemory){
   const incoming=next.get(id), current=previous.get(id);
   // Most records already match the direct publication transaction. Skip
   // writes and extra reads when the snapshots agree; a mismatch always
   // rechecks the current canonical record before changing its projection.
   if((incoming&&current&&Object.keys(incoming).length===Object.keys(current).length&&Object.keys(incoming).every(key=>incoming[key]===current[key]))||(!incoming&&current&&!current.active)){
     next.delete(id);previous.delete(id);continue;
   }
   await store.runTransaction(db,async tx=>{
     const canonical=(await tx.get(store.doc(db,'events',id))).data();
     const target=store.doc(db,'studentAgenda',seasonId,'events',id);
     const projected=(await tx.get(target)).data();
     if(isTeamMemoryEvent(canonical)&&canonical.seasonId===seasonId){
       const value=projectEvent(canonical,seasonId);
       if(!projected||Object.keys(value).some(key=>projected[key]!==value[key]))tx.set(target,value);
     }else if(isTeamMemoryEvent(projected)&&projected.active){
       tx.set(target,{...projected,description:'',active:false});
     }
   });
   next.delete(id);previous.delete(id);
 }
 const changes=[];
 for(const [id,event] of next){const old=previous.get(id);if(!old||Object.keys(old).length!==Object.keys(event).length||Object.keys(event).some(key=>old[key]!==event[key]))changes.push([id,event]);}
 for(const [id,event] of previous)if(event.active&&!next.has(id))changes.push([id,{...event,active:false}]);
 for(let i=0;i<changes.length;i+=100){const batch=store.writeBatch(db);for(const [id,d] of changes.slice(i,i+100))batch.set(store.doc(db,'studentAgenda',seasonId,'events',id),d);await batch.commit();}
}
