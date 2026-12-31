import {collection,doc,query,where,onSnapshot,runTransaction,serverTimestamp} from 'firebase/firestore';
import {assertActiveSeason} from './teamProcesses.js';
import {newPeerHelp,revisePeerHelp,peerHelpId,peerHelpVisible} from '../utils/peerHelp.js';
const adapter={collection,doc,query,where,onSnapshot,runTransaction,serverTimestamp};
const ownerId=user=>user?.studentId||user?.data?.id;
const coachUser=user=>user?.type==='admin';
const sessions=(store,db,season)=>store.collection(db,'peerHelpSeasons',season,'sessions');
function checkScope(user,seasonId){
  if(!peerHelpId(seasonId)||!coachUser(user)&&!(user?.type==='student'&&peerHelpId(ownerId(user))))throw Error('Acesso não confirmado.');
}
export function subscribePeerHelp({db,user,seasonId,onData,onError,onUnconfirmed=()=>{},store=adapter}){
  checkScope(user,seasonId);
  const coach=coachUser(user),owner=ownerId(user),ref=sessions(store,db,seasonId);
  const queries=coach?[ref]:['learnerId','mentorId'].map(field=>store.query(ref,store.where(field,'==',owner)));
  let live=true,views=Array(queries.length).fill(null);
  const stop=queries.map((ref,index)=>store.onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
    if(!live)return;
    if(snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites){views[index]=null;onUnconfirmed();return;}
    views[index]=snapshot.docs.map(item=>({...item.data(),id:item.id})).filter(record=>record.seasonId===seasonId&&peerHelpVisible(record,owner,coach));
    if(views.every(Boolean)){const rows=[...new Map(views.flat().map(record=>[record.id,record])).values()];onData(rows);}
  },error=>{if(live){views[index]=null;onError(error);}}));
  return ()=>{live=false;stop.forEach(off=>off?.());};
}
export async function savePeerHelp({db,user,seasonId,action,id,expectedRevision,learnerId,mentorId,topic,goal,practiceDate,reflection,store=adapter}){
  checkScope(user,seasonId);
  const coach=coachUser(user),owner=ownerId(user),base=sessions(store,db,seasonId);
  if(action!=='create'&&!peerHelpId(id))throw Error('Registro inválido.');
  const ref=action==='create'?store.doc(base):store.doc(db,'peerHelpSeasons',seasonId,'sessions',id);
  // Student cannot read workspace settings. Authoritative season check is also enforced
  // server-side for every write including student requests/feedback.
  return store.runTransaction(db,async tx=>{
    if(coach)await assertActiveSeason(tx,db,seasonId,store);
    const stamp=store.serverTimestamp();
    if(action==='create'){
      if(!peerHelpId(learnerId)||!coach&&learnerId!==owner)throw Error('Escolha seu próprio cadastro.');
      const learner=(await tx.get(store.doc(db,'students',learnerId))).data();
      const next=newPeerHelp({seasonId,learner:{...learner,id:learnerId},topic,goal,stamp});
      tx.set(ref,next);return ref.id;
    }
    const before=(await tx.get(ref)).data();
    if(!before||before.seasonId!==seasonId||before.revision!==expectedRevision||!peerHelpVisible(before,owner,coach))throw Error('Este registro mudou. Abra a versão atualizada.');
    let mentor;
    if(action==='assign'&&coach){
      if(!peerHelpId(mentorId))throw Error('Escolha um integrante ativo.');
      mentor={...(await tx.get(store.doc(db,'students',mentorId))).data(),id:mentorId};
    }
    const next=revisePeerHelp(before,{action,mentor,practiceDate,reflection,coach,owner,stamp});
    tx.set(ref,next);return ref.id;
  });
}
