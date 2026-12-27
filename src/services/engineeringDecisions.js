import { doc, onSnapshot, runTransaction } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { DECISION_LIMIT, validateDecision, reviseDecisionList } from '../utils/engineeringDecisions.js';
const adapter={doc,onSnapshot,runTransaction};
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const refFor=(store,db,seasonId)=>store.doc(db,'teamSeasons',seasonId,'workspace','engineering-decisions');
const empty={revision:0,entries:[]};
function readRecord(data,seasonId){
 if(!data)return empty;
 if(data.seasonId!==seasonId||!Number.isSafeInteger(data.revision)||data.revision<1||!Array.isArray(data.entries)||data.entries.length>DECISION_LIMIT)throw Error('Registro de outra temporada ou inválido.');
 const entries=data.entries.map(validateDecision);
 if(new Set(entries.map(item=>item.id)).size!==entries.length)throw Error('Diário com registros duplicados.');
 return {revision:data.revision,entries};
}
export const engineeringDecisionStore={
 subscribe:({db,seasonId,user,onData,onError,store=adapter})=>{
  if(user?.type!=='admin'||!validId(seasonId)){onError(Error('Apenas o técnico pode abrir o diário de decisões.'));return ()=>{};}
  return store.onSnapshot(refFor(store,db,seasonId),snapshot=>{try{onData(readRecord(snapshot.data(),seasonId));}catch(error){onError(error);}},onError);
 },
 save:async({db,seasonId,user,entry,edit,expectedRevision,store=adapter})=>{
  if(user?.type!=='admin'||!validId(seasonId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Apenas o técnico pode registrar decisões na temporada ativa.');
  return store.runTransaction(db,async transaction=>{
    await assertActiveSeason(transaction,db,seasonId,store);
    const ref=refFor(store,db,seasonId);
    const previous=readRecord((await transaction.get(ref)).data(),seasonId);
    if(previous.revision!==expectedRevision)throw Error('O diário mudou em outro computador. Reabra a decisão e confira os dados.');
    const entries=reviseDecisionList(previous.entries,entry,{edit});
    const result={revision:previous.revision+1,entries};
    transaction.set(ref,{...result,seasonId,title:'Diário de decisões de engenharia',updatedAt:new Date().toISOString()});
    return result;
  });
 }
};
