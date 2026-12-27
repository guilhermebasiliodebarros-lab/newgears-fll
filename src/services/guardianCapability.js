import {doc,getDocFromServer,runTransaction,serverTimestamp,Timestamp} from 'firebase/firestore';
import {validateGuardianSummary,validPortalId} from '../utils/guardianPortal.js';
import {createFamilyCredentials,familyAccessDigest,validFamilyDigest} from '../utils/guardianCapability.js';
const adapter={doc,getDoc:getDocFromServer,runTransaction,serverTimestamp};
const ref=(store,db,name,id)=>store.doc(db,name,id);
function minimalRecord(value){
 const record=validateGuardianSummary(value);
 if(!/^[^\s@/]{1,40}$/.test(record.displayName))throw Error('Use apenas o primeiro nome ou apelido, sem espaços.');
 return record;
}
const validate=(user,id)=>{if(user?.type!=='admin'||!validPortalId(id))throw Error('Ação exclusiva do técnico.');};
export async function readFamilySummary({db,secret,code,store=adapter}){
 const digest=await familyAccessDigest(secret,code);
 const snapshot=await store.getDoc(ref(store,db,'guardianFamilySummaries',digest));
 if(!snapshot.exists())throw Error('Consulta indisponível.');
 const data=snapshot.data();
 return {...validateGuardianSummary(data),updatedAt:data.updatedAt??null};
}
export const guardianCapabilityStore={
 async load({db,user,id,store=adapter}){
  validate(user,id);
  const snapshot=await store.getDoc(ref(store,db,'guardianFamilyAccess',id));
  return snapshot.exists()?snapshot.data():null;
 },
 async issue({db,user,id,expectedRevision,store=adapter}){
  validate(user,id);
  const {secret,code}=createFamilyCredentials(),digest=await familyAccessDigest(secret,code);
  const expiresAt=Timestamp.fromMillis(Date.now()+29*86400000);
  await store.runTransaction(db,async tx=>{
   const [summary,old,index,existing]=await Promise.all([
    tx.get(ref(store,db,'guardianPortals',id)),tx.get(ref(store,db,'guardianFamilyAccess',id)),
    tx.get(ref(store,db,'guardianFamilyIndex',digest)),tx.get(ref(store,db,'guardianFamilySummaries',digest))]);
   if(index.exists()||existing.exists())throw Error('Gere outro link.');
   if(!summary.exists()||summary.data().revision!==expectedRevision)throw Error('Publique e reabra o resumo antes de gerar o link.');
   const stamp=store.serverTimestamp();
   const record={...minimalRecord(summary.data()),revision:1,updatedAt:stamp};
   tx.set(ref(store,db,'guardianFamilyAccess',id),{digest,active:true,expiresAt,updatedAt:stamp});
   tx.set(ref(store,db,'guardianFamilyIndex',digest),{portalId:id});
   tx.set(ref(store,db,'guardianFamilySummaries',digest),record);
  });
  return {secret,code,expiresAt};
 },
 async update({db,user,id,digest,expectedRevision,store=adapter}){
  validate(user,id);if(!validFamilyDigest(digest))throw Error('Link inválido.');
  await store.runTransaction(db,async tx=>{
   const [summary,access,before]=await Promise.all([tx.get(ref(store,db,'guardianPortals',id)),tx.get(ref(store,db,'guardianFamilyAccess',id)),tx.get(ref(store,db,'guardianFamilySummaries',digest))]);
   if(!summary.exists()||summary.data().revision!==expectedRevision||!access.exists()||access.data().digest!==digest||!access.data().active||!before.exists())throw Error('Consulta alterada. Reabra antes de atualizar.');
   const stamp=store.serverTimestamp();
   tx.set(ref(store,db,'guardianFamilyAccess',id),{...access.data(),expiresAt:Timestamp.fromMillis(Date.now()+29*86400000),updatedAt:stamp});
   tx.set(ref(store,db,'guardianFamilySummaries',digest),{...minimalRecord(summary.data()),revision:before.data().revision+1,updatedAt:stamp});
  });
 },
 async revoke({db,user,id,digest,store=adapter}){
  validate(user,id);if(!validFamilyDigest(digest))throw Error('Link inválido.');
  await store.runTransaction(db,async tx=>{
   const access=ref(store,db,'guardianFamilyAccess',id),snapshot=await tx.get(access);
   if(!snapshot.exists()||snapshot.data().digest!==digest)throw Error('Consulta alterada. Reabra antes de revogar.');
   tx.set(access,{...snapshot.data(),active:false,updatedAt:store.serverTimestamp()});
  });
 }
};
