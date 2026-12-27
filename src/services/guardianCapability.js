import {doc,getDocFromServer,runTransaction,serverTimestamp,Timestamp} from 'firebase/firestore';
import {validateGuardianSummary,validPortalId,minimalGuardianSummary} from '../utils/guardianPortal.js';
import {createFamilyCredentials,familyAccessDigest,validFamilyDigest,validFamilySecret} from '../utils/guardianCapability.js';
// One year without any reviewed publication is a final safety cutoff. The
// season archive/inactive-roster checks revoke access sooner, independently.
export const seasonFamilyExpiry=()=>Timestamp.fromMillis(Date.now()+365*86400000);
const adapter={doc,getDoc:getDocFromServer,runTransaction,serverTimestamp,Timestamp};
const ref=(store,db,name,id)=>store.doc(db,name,id);
const validate=(user,id)=>{if(user?.type!=='admin'||!validPortalId(id))throw Error('Ação exclusiva do técnico.');};
export async function readFamilySummary({db,secret,store=adapter}){
 const digest=await familyAccessDigest(secret);
 const snapshot=await store.getDoc(ref(store,db,'guardianFamilySummaries',digest));
 if(!snapshot.exists())throw Error('Consulta indisponível.');
 const data=snapshot.data();
 return {...validateGuardianSummary(data),updatedAt:data.updatedAt??null};
}
export const guardianCapabilityStore={
 async load({db,user,id,store=adapter}){
  validate(user,id);
  const snapshot=await store.getDoc(ref(store,db,'guardianFamilyAccess',id));
  if(!snapshot.exists())return null;
  const access=snapshot.data();
  // The recoverable token lives only in this coach-only document. Refuse to
  // display a token whose digest does not match the stored capability index.
  if(access.secret!=null&&(!validFamilySecret(access.secret)||await familyAccessDigest(access.secret)!==access.digest))throw Error('Link familiar inconsistente. Gere outro de forma autorizada.');
  return access;
 },
 async issue({db,user,id,expectedRevision,replaceExisting=false,store=adapter}){
  validate(user,id);
  const {secret}=createFamilyCredentials(),digest=await familyAccessDigest(secret);
  const expiresAt=seasonFamilyExpiry(); // Each reviewed publication refreshes this safety window.
  await store.runTransaction(db,async tx=>{
   const [summary,old,index,existing]=await Promise.all([
    tx.get(ref(store,db,'guardianPortals',id)),tx.get(ref(store,db,'guardianFamilyAccess',id)),
    tx.get(ref(store,db,'guardianFamilyIndex',digest)),tx.get(ref(store,db,'guardianFamilySummaries',digest))]);
   if(old.exists()&&old.data().active&&!replaceExisting)throw Error('Este integrante já possui um link ativo.');
   if(index.exists()||existing.exists())throw Error('Gere outro link.');
   if(!summary.exists()||summary.data().revision!==expectedRevision)throw Error('Publique e reabra o resumo antes de gerar o link.');
   const stamp=store.serverTimestamp();
   const record={...minimalGuardianSummary(summary.data()),revision:1,updatedAt:stamp};
   tx.set(ref(store,db,'guardianFamilyAccess',id),{digest,secret,active:true,expiresAt,updatedAt:stamp});
   tx.set(ref(store,db,'guardianFamilyIndex',digest),{portalId:id});
   tx.set(ref(store,db,'guardianFamilySummaries',digest),record);
  });
  return {secret,expiresAt};
 },
 async update({db,user,id,digest,expectedRevision,store=adapter}){
  validate(user,id);if(!validFamilyDigest(digest))throw Error('Link inválido.');
  await store.runTransaction(db,async tx=>{
   const [summary,access,before]=await Promise.all([tx.get(ref(store,db,'guardianPortals',id)),tx.get(ref(store,db,'guardianFamilyAccess',id)),tx.get(ref(store,db,'guardianFamilySummaries',digest))]);
   if(!summary.exists()||summary.data().revision!==expectedRevision||!access.exists()||access.data().digest!==digest||!access.data().active||!before.exists())throw Error('Consulta alterada. Reabra antes de atualizar.');
   const stamp=store.serverTimestamp();
   tx.set(ref(store,db,'guardianFamilyAccess',id),{...access.data(),expiresAt:seasonFamilyExpiry(),updatedAt:stamp});
   tx.set(ref(store,db,'guardianFamilySummaries',digest),{...minimalGuardianSummary(summary.data()),revision:before.data().revision+1,updatedAt:stamp});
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
