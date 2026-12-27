import { doc,onSnapshot,runTransaction } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { readInventory,updateInventory } from '../utils/teamInventory.js';
const adapter={doc,onSnapshot,runTransaction};
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const refFor=(store,db,seasonId)=>store.doc(db,'teamSeasons',seasonId,'workspace','inventory');
export const teamInventoryStore={
 subscribe:({db,seasonId,user,onData,onError,store=adapter})=>{
  if(user?.type!=='admin'||!validId(seasonId)){onError(Error('Apenas o técnico pode consultar o inventário.'));return()=>{};}
  return store.onSnapshot(refFor(store,db,seasonId),{includeMetadataChanges:true},snapshot=>{try{if(snapshot.metadata?.fromCache)return;onData(readInventory(snapshot.data(),seasonId));}catch(error){onError(error);}},onError);
 },
 save:async({db,seasonId,user,item,event,editMetadata=false,expectedRevision,store=adapter})=>{
  if(user?.type!=='admin'||!validId(seasonId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Apenas o técnico pode registrar o inventário da temporada ativa.');
  return store.runTransaction(db,async tx=>{
   await assertActiveSeason(tx,db,seasonId,store);
   const ref=refFor(store,db,seasonId);
   const before=readInventory((await tx.get(ref)).data(),seasonId);
   if(before.revision!==expectedRevision)throw Error('O inventário mudou em outro computador. Confira o saldo e abra novamente o registro.');
   const result=updateInventory(before,{item,event,editMetadata});
   tx.set(ref,{...result,seasonId,title:'Inventário e manutenção',updatedAt:new Date().toISOString()});
   return result;
  });
 }
};
