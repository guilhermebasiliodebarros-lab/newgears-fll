import {doc,collection,runTransaction,getDocFromServer,getDocsFromServer,serverTimestamp} from 'firebase/firestore';
import {assertActiveSeason} from './teamProcesses.js';
import {manualId,manualEventId,validateManual,validateManualSections,nextMemberManual,memberManualEvent,isMemberManualEvent} from '../utils/memberManual.js';
const adapter={doc,collection,runTransaction,getDocFromServer,getDocsFromServer,serverTimestamp};
const headerRef=(store,db,seasonId)=>store.doc(db,'teamSeasons',seasonId,'workspace','member-manual');
const versionMembers=(seasonId,manualEvent)=>['memberManualAcknowledgements',seasonId,'versions',manualEvent,'members'];
const validEventId=(id,seasonId)=>typeof id==='string'&&id.startsWith('member-manual-'+seasonId+'-')&&/^\d{6,}$/.test(id.slice(('member-manual-'+seasonId+'-').length));

export async function publishMemberManual({db,user,seasonId,sections,expectedRevision,confirmed,mutationId,store=adapter,now=()=>new Date()}){
 if(user?.type!=='admin'||!manualId(seasonId)||!manualId(mutationId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||confirmed!==true)throw Error('Somente o técnico pode confirmar e publicar nova edição.');
 return store.runTransaction(db,async tx=>{
  const cycle=await assertActiveSeason(tx,db,seasonId,store);
  const head=headerRef(store,db,seasonId);
  const saved=(await tx.get(head)).data();
  if(saved&&saved.seasonId!==seasonId)throw Error('Registro de outra temporada.');
  const previous=saved?validateManual(saved.record):null;
  if(saved?.mutationId===mutationId){
   if(expectedRevision!==previous.revision-1||JSON.stringify(validateManualSections(sections))!==JSON.stringify(previous.sections))throw Error('A edição já foi publicada com outros dados.');
   return {...previous,id:saved.currentEventId};
  }
  const record=nextMemberManual({previous,sections,expectedRevision,confirmed,now:now()});
  const id=manualEventId(seasonId,record.revision),event=memberManualEvent(record,seasonId);
  const ref=store.doc(db,'events',id);
  if((await tx.get(ref)).data())throw Error('O histórico mudou. Reabra o manual.');
  tx.set(head,{seasonId,title:'Manual do integrante',record,currentEventId:id,mutationId});
  tx.set(ref,event);
  if(cycle.studentProjectionVersion===1)tx.set(store.doc(db,'studentAgenda',seasonId,'events',id),{...event,active:true});
  return {...record,id};
 });
}

function parseAcknowledgement(value,seasonId,eventId,studentId){
 if(!value||value.seasonId!==seasonId||value.manualId!==eventId||value.studentId!==studentId||!manualId(value.actorUid))return null;
 const readAt=typeof value.acknowledgedAt?.toDate==='function'?value.acknowledgedAt.toDate():null;
 if(!(readAt instanceof Date)||!Number.isFinite(readAt.getTime()))return null;
 return {studentId,at:readAt.toISOString()};
}

// All reads come from the dedicated records, never diaries, XP or attendance.
export async function readManualAcknowledgements({db,user,seasonId,eventId,store=adapter}){
 if(!manualId(seasonId)||!validEventId(eventId,seasonId))throw Error('Edição ou temporada inválida.');
 const path=versionMembers(seasonId,eventId);
 if(user?.type==='admin'){
  const result=await store.getDocsFromServer(store.collection(db,...path));
  return result.docs.map(row=>parseAcknowledgement(row.data(),seasonId,eventId,row.id)).filter(Boolean);
 }
 if(user?.type!=='student'||!manualId(user.studentId))throw Error('Entre com o acesso do integrante.');
 const row=await store.getDocFromServer(store.doc(db,...path,user.studentId));
 const result=parseAcknowledgement(row.data(),seasonId,eventId,user.studentId);
 return result?[result]:[];
}
export async function acknowledgeMemberManual({db,user,seasonId,eventId,confirmed,store=adapter}){
 if(user?.type!=='student'||!manualId(user.studentId)||!manualId(user.uid)||!manualId(seasonId)||!validEventId(eventId,seasonId)||confirmed!==true)throw Error('Confirme a leitura no seu próprio acesso.');
 const path=versionMembers(seasonId,eventId),ref=store.doc(db,...path,user.studentId);
 await store.runTransaction(db,async tx=>{
  const cycle=await assertActiveSeason(tx,db,seasonId,store);
  if(cycle.studentProjectionVersion!==1)throw Error('O acesso do aluno ainda não foi habilitado.');
  const published=(await tx.get(store.doc(db,'studentAgenda',seasonId,'events',eventId))).data();
  if(!isMemberManualEvent(published)||published.active!==true||published.seasonId!==seasonId)throw Error('Esta edição ainda não está disponível para leitura.');
  const old=(await tx.get(ref)).data();
  if(old){
   if(!parseAcknowledgement(old,seasonId,eventId,user.studentId))throw Error('Confirmação anterior inválida. Peça ajuda ao técnico.');
   return;
  }
  tx.set(ref,{seasonId,manualId:eventId,studentId:user.studentId,actorUid:user.uid,acknowledgedAt:store.serverTimestamp()});
 });
 const records=await readManualAcknowledgements({db,user,seasonId,eventId,store});
 if(!records.length)throw Error('Não foi possível confirmar o registro no servidor. Tente consultar novamente.');
 return records[0];
}
