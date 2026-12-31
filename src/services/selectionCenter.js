import {collection,doc,query,where,limit,onSnapshot,runTransaction} from 'firebase/firestore';
import {assertActiveSeason} from './teamProcesses.js';
import {SELECTION_KIND,MAX_SELECTION_CANDIDATES,safeSelectionId,validateSelectionRecord,reviseSelectionRecord} from '../utils/selectionCenter.js';
const adapter={collection,doc,query,where,limit,onSnapshot,runTransaction};
const prefix='selection-candidate-';
const authorized=(user,seasonId)=>user?.type==='admin'&&safeSelectionId(seasonId);
export const selectionCenterStore={
 subscribe({db,user,seasonId,onData,onError,store=adapter}){
  if(!authorized(user,seasonId)){onError(Error('Somente o técnico pode consultar a seletiva privada.'));return()=>{};}
  // Include tombstones in the limit to avoid hiding unknown legacy/partial rows.
  const source=store.query(store.collection(db,'teamSeasons',seasonId,'workspace'),store.where('kind','==',SELECTION_KIND),store.limit(MAX_SELECTION_CANDIDATES+1));
  return store.onSnapshot(source,{includeMetadataChanges:true},snapshot=>{
   try{
    if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){onData({ready:false,rows:[],partial:false});return;}
    const rows=snapshot.docs.slice(0,MAX_SELECTION_CANDIDATES).map(item=>{
     if(!item.id.startsWith(prefix))throw Error('Identificação de ficha inválida.');
     return validateSelectionRecord(item.data(),{seasonId,candidateId:item.id.slice(prefix.length)});
    });
    if(new Set(rows.map(row=>row.id)).size!==rows.length)throw Error('Fichas duplicadas.');
    onData({ready:true,rows,partial:snapshot.docs.length>MAX_SELECTION_CANDIDATES});
   }catch(error){onError(error);}
  },onError);
 },
 async save({db,user,seasonId,candidateId,expectedRevision,input,store=adapter,now}){
  if(!authorized(user,seasonId)||!safeSelectionId(candidateId))throw Error('Somente o técnico pode salvar fichas da temporada ativa.');
  const ref=store.doc(db,'teamSeasons',seasonId,'workspace',prefix+candidateId);
  return store.runTransaction(db,async tx=>{
   await assertActiveSeason(tx,db,seasonId,store);
   const prior=(await tx.get(ref)).data();
   const next=reviseSelectionRecord(prior,input,{seasonId,candidateId,expectedRevision,now});
   tx.set(ref,next); // Replace, not merge: removing a candidate clears the former identifying fields.
   return next;
  });
 }
};
