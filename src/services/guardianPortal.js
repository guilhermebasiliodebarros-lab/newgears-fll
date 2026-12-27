import {doc,collection,getDocFromServer,getDocsFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {seasonFamilyExpiry} from './guardianCapability.js';
import {assertActiveSeason} from './teamProcesses.js';
import {normalizedEmail,validGuardianEmail,validPortalId,validateGuardianSummary,minimalGuardianSummary} from '../utils/guardianPortal.js';
const adapter={doc,collection,getDoc:getDocFromServer,getDocs:getDocsFromServer,runTransaction,serverTimestamp};
const idValid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
const coach=user=>{if(user?.type!=='admin')throw Error('Apenas o técnico pode gerenciar o portal.');};
const pointer=(store,db,student,season)=>store.doc(db,'guardianPortalLinks',student,'seasons',season);
const registry=(store,db,id)=>store.doc(db,'guardianPortalRegistry',id);
const projection=(store,db,id)=>store.doc(db,'guardianPortals',id);
const familyAccess=(store,db,id)=>store.doc(db,'guardianFamilyAccess',id);
const familyProjection=(store,db,digest)=>store.doc(db,'guardianFamilySummaries',digest);
const grantRef=(store,db,id,email)=>store.doc(db,'guardianPortalRegistry',id,'grants',email);
export async function readGuardianPortal({db,id,store=adapter}){
 if(!validPortalId(id))throw Error('Link inválido.');
 const snapshot=await store.getDoc(projection(store,db,id));
 if(!snapshot.exists())throw Error('Resumo não disponível.');
 const data=snapshot.data();
 return {...validateGuardianSummary(data),updatedAt:data.updatedAt??null};
}
export const guardianPortalStore={
 load:async({db,user,studentId,seasonId,store=adapter})=>{
  coach(user);if(!idValid(studentId)||!idValid(seasonId))throw Error('Confira aluno e temporada.');
  const pointerData=(await store.getDoc(pointer(store,db,studentId,seasonId))).data();
  if(!pointerData)return null;
  const id=pointerData.portalId;if(!validPortalId(id))throw Error('Link inválido.');
  const [r,p,g]=await Promise.all([store.getDoc(registry(store,db,id)),store.getDoc(projection(store,db,id)),store.getDocs(store.collection(db,'guardianPortalRegistry',id,'grants'))]);
  const data=r.data(),summary=p.data();
  if(!data||data.studentId!==studentId||data.seasonId!==seasonId||!summary)throw Error('Cadastro incompleto. Confira com o técnico.');
  return {id,active:data.active===true,summary:{...validateGuardianSummary(summary),updatedAt:summary.updatedAt,revision:summary.revision},grants:g.docs.map(row=>({email:row.id,...row.data()}))};
 },
 publish:async({db,user,studentId,seasonId,record,expectedRevision=0,newId=()=>crypto.randomUUID(),store=adapter})=>{
  coach(user);if(!idValid(studentId)||!idValid(seasonId)||!Number.isInteger(expectedRevision)||expectedRevision<0)throw Error('Confira aluno e temporada.');
  const clean=validateGuardianSummary(record);
  return store.runTransaction(db,async tx=>{
   await assertActiveSeason(tx,db,seasonId,store);
   const student=(await tx.get(store.doc(db,'students',studentId))).data();
   if(!student||student.status==='inactive')throw Error('Somente integrante ativo pode ter resumo publicado.');
   const ptr=pointer(store,db,studentId,seasonId),previous=(await tx.get(ptr)).data();
   const id=previous?.portalId||newId();if(!validPortalId(id))throw Error('Link inválido.');
   const reg=registry(store,db,id),data=(await tx.get(reg)).data(),pr=projection(store,db,id),before=(await tx.get(pr)).data();
   if(previous&&(!data||data.studentId!==studentId||data.seasonId!==seasonId||!before))throw Error('Cadastro incompleto; não atualize este link.');
   if(!previous&&(data||before))throw Error('Identificador já utilizado. Tente novamente.');
   if((before?.revision||0)!==expectedRevision)throw Error('Resumo atualizado em outro dispositivo. Reabra antes de salvar.');
   // An explicit, reviewed coach publication also refreshes the same family
   // link atomically. Never copy internal student documents into its summary.
   const ar=familyAccess(store,db,id);
   const activeAccess=previous&&data.active?(await tx.get(ar)).data():null;
   let fr, familyBefore, familyClean;
   if(activeAccess?.active){
    if(!/^[a-f0-9]{64}$/.test(activeAccess.digest))throw Error('Link familiar inconsistente.');
    fr=familyProjection(store,db,activeAccess.digest);
    familyBefore=(await tx.get(fr)).data();
    if(!familyBefore)throw Error('Link familiar sem resumo. Confira ou substitua antes de salvar.');
    familyClean=minimalGuardianSummary(clean);
   }
   const stamp=store.serverTimestamp();
   if(!previous){tx.set(ptr,{portalId:id});tx.set(reg,{studentId,seasonId,active:true,createdAt:stamp,updatedAt:stamp});}
   tx.set(pr,{...clean,revision:expectedRevision+1,updatedAt:stamp});
   if(familyClean){
    tx.set(ar,{...activeAccess,expiresAt:seasonFamilyExpiry(),updatedAt:stamp});
    tx.set(fr,{...familyClean,revision:familyBefore.revision+1,updatedAt:stamp});
   }
   return id;
  });
 },
 grant:async({db,user,studentId,seasonId,id,email,role,active,store=adapter})=>{
  coach(user);email=normalizedEmail(email);
  if(!validPortalId(id)||!validGuardianEmail(email)||!['family','management'].includes(role)||typeof active!=='boolean')throw Error('Confira e-mail e tipo de acesso.');
  return store.runTransaction(db,async tx=>{
   if(active)await assertActiveSeason(tx,db,seasonId,store);
   const data=(await tx.get(registry(store,db,id))).data();
   if(!data||data.studentId!==studentId||data.seasonId!==seasonId||active&&!data.active)throw Error('Confira o cadastro do portal.');
   if(active){const student=(await tx.get(store.doc(db,'students',studentId))).data();if(!student||student.status==='inactive')throw Error('Integrante inativo.');}
   const ref=grantRef(store,db,id,email);const before=(await tx.get(ref)).data();
   if(!active&&!before)throw Error('Acesso inexistente.');
   tx.set(ref,{role:active?role:before.role,active,updatedAt:store.serverTimestamp()});
  });
 },
 setActive:async({db,user,studentId,seasonId,id,active,store=adapter})=>{
  coach(user);if(!validPortalId(id)||typeof active!=='boolean')throw Error('Link inválido.');
  return store.runTransaction(db,async tx=>{
   if(active)await assertActiveSeason(tx,db,seasonId,store);
   const ref=registry(store,db,id),data=(await tx.get(ref)).data();
   if(!data||data.studentId!==studentId||data.seasonId!==seasonId)throw Error('Cadastro inválido.');
   if(active){const student=(await tx.get(store.doc(db,'students',studentId))).data();if(!student||student.status==='inactive')throw Error('Integrante inativo.');}
   tx.set(ref,{...data,active,updatedAt:store.serverTimestamp()});
  });
 }
};
