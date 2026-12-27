import {collection,doc,getDocFromServer,getDocsFromServer,runTransaction} from 'firebase/firestore';
import {handleManagementRequest} from '../../server/management/api.js';
import {loadSecuritySession} from './securitySession.js';
import {activeManagementProfile,isManagementId,managementText} from '../utils/seasonManagement.js';

const firebaseStore={collection,doc,getDocFromServer,getDocsFromServer,runTransaction};
const value=snap=>snap.exists()?{...snap.data(),id:snap.id}:null;
const clean=record=>Object.fromEntries(Object.entries(record).filter(([key,v])=>key!=='id'&&!key.startsWith('_')&&v!==undefined));
const dateId=/^\d{4}-\d{2}-\d{2}$/;

// Fixed per-student path boundary; permissions also enforced by Firestore.
export function keylessStudentStore(db,season,id,store=firebaseStore){
  if(!isManagementId(season)||!isManagementId(id))throw Error('Temporada ou integrante inválido.');
  const root='seasonManagement/'+season;
  const ownPath=p=>{
    if(p==='settings/workspace_season'||p==='students/'+id)return true;
    if(!p.startsWith(root+'/'))return false;
    const [kind,key,child,block,...extra]=p.slice(root.length+1).split('/');
    return extra.length===0 && ['days','trainingAssessments'].includes(kind) && key?.endsWith('__'+id) && dateId.test(key.slice(0,-id.length-2))
      && (!child || (kind==='trainingAssessments'&&child==='photos'&&['first','second','result'].includes(block)));
  };
  const ref=p=>{if(!ownPath(p))throw Error('Consulta privada indisponível.');return store.doc(db,p);};
  return {
    get:async p=>value(await store.getDocFromServer(ref(p))),
    async transaction(work){
      return store.runTransaction(db,async transaction=>{
        const writes=[];
        const result=await work({
          get:async p=>value(await transaction.get(ref(p))),
          set(p,record,merge=false){
            if(!p.startsWith(root+'/')||!ownPath(p))throw Error('Alteração privada indisponível.');
            writes.push({ref:ref(p),data:clean(record),merge});
          }
        });
        for(const item of writes){if(item.merge)transaction.update(item.ref,item.data);else transaction.set(item.ref,item.data);}
        return result;
      });
    }
  };
}

export function createKeylessStudentManagement({db,getAccount,seasonId,store=firebaseStore,now}){
 async function call(target,input){
   const {user}=await loadSecuritySession(db,getAccount());
   if(user.role!=='student')throw Error('Entre no seu perfil de aluno.');
   if(target.studentId&&target.studentId!==user.studentId||input?.studentId&&input.studentId!==user.studentId)throw Error('O acompanhamento é individual.');
   const settings=(await store.getDocFromServer(store.doc(db,'settings','workspace_season'))).data();
   if(activeManagementProfile(settings)?.seasonId!==seasonId||settings.studentProjectionVersion!==1||settings.transitionLock)throw Error('O acompanhamento individual ainda precisa ser ativado nesta temporada.');
   const base='seasonManagement/'+seasonId+'/studentConduct/'+user.studentId;
   const ref=store.doc(db,base);
   async function conduct(){
     const data=(await store.getDocFromServer(ref)).data()||{occurrences:[],cases:[]};
     const responses=await store.getDocsFromServer(store.collection(db,base,'responses'));
     const byId=new Map(responses.docs.map(r=>[r.id,r.data().text]));
     return {member:{occurrences:data.occurrences.map(r=>({...r,...(byId.has(r.id)?{response:{text:byId.get(r.id)}}:{})})),cases:data.cases}};
   }
   if(target.section==='conduct'&&!input)return conduct();
   if(input?.action==='respond'){
     if(!isManagementId(input.id))throw Error('Ocorrência inválida.');
     const text=managementText(input.response,3,350,'Escreva sua manifestação em 3 a 350 caracteres.');
     await store.runTransaction(db,async tx=>{
       const snapshot=await tx.get(ref);
       if(!snapshot.data()?.pendingIds?.includes(input.id))throw Error('A ocorrência não está mais em análise.');
       tx.set(store.doc(db,base,'responses',input.id),{text,by:user.name,byId:user.uid,at:(now?.()||new Date()).toISOString()});
     });
     return conduct();
   }
   const request=new Request('https://newgears.invalid/api/team-management?'+new URLSearchParams({...target,season:seasonId}),input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{});
   const response=await handleManagementRequest(request,{TEAM_MANAGEMENT_ENABLED:'true'},{authenticate:async()=>user,store:keylessStudentStore(db,seasonId,user.studentId,store),now:now?.()||new Date(),mailAvailable:false,fetch:async()=>{throw Error('Envio externo desativado.');}});
   const body=await response.json();
   if(!response.ok)throw Error(body.error||'Não foi possível concluir a operação.');
   return body;
 }
 return {read:target=>call(target),write:input=>call({},input)};
}
