import { doc, onSnapshot, runTransaction, serverTimestamp } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { validateSkills } from '../utils/teamSkills.js';
const adapter={doc,onSnapshot,runTransaction,serverTimestamp};
const validId=(id)=>typeof id==='string' && /^[A-Za-z0-9_-]{1,120}$/.test(id);
export function subscribeTeamSkills({db, studentId, seasonId, onData, onError, store=adapter}) {
  if(!validId(studentId)||!validId(seasonId)) throw Error('Selecione integrante e temporada válidos.');
  return store.onSnapshot(store.doc(db,'students',studentId,'skillDevelopment',seasonId),snapshot=>{
    try{
      if(!snapshot.exists()){onData(null);return;}
      const data=snapshot.data();
      if(data.seasonId!==seasonId||data.studentId!==studentId||!Number.isInteger(data.revision)||data.revision<1)throw Error('Registro inválido.');
      onData({...validateSkills(data),revision:data.revision});
    }catch(error){onError(error);}
  },onError);
}
export async function saveTeamSkills({db,user,studentId,seasonId,record,expectedRevision,store=adapter}) {
  if(user?.type!=='admin')throw Error('Somente o técnico pode registrar o desenvolvimento.');
  if(!validId(studentId)||!validId(seasonId)||!Number.isInteger(expectedRevision)||expectedRevision<0)throw Error('Integrante ou temporada inválida.');
  const clean=validateSkills(record);
  return store.runTransaction(db,async tx=>{
    await assertActiveSeason(tx,db,seasonId,store);
    const student=(await tx.get(store.doc(db,'students',studentId))).data();
    if(!student||student.status==='inactive')throw Error('Selecione um integrante ativo.');
    const ref=store.doc(db,'students',studentId,'skillDevelopment',seasonId);
    const before=(await tx.get(ref)).data();
    if((before?.revision||0)!==expectedRevision)throw Error('O registro foi atualizado. Reabra a versão mais recente antes de continuar.');
    const result={ ...clean,studentId,seasonId,revision:expectedRevision+1,updatedAt:store.serverTimestamp() };
    tx.set(ref,result);
    return result.revision;
  });
}
