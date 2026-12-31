import { doc, onSnapshot, runTransaction, serverTimestamp, getDocFromServer } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { SKILL_HISTORY_LIMIT, validateSkills } from '../utils/teamSkills.js';
const adapter={doc,onSnapshot,runTransaction,serverTimestamp,getDoc:getDocFromServer};
const validId=(id)=>typeof id==='string' && /^[A-Za-z0-9_-]{1,120}$/.test(id);
const eventId=(studentId,seasonId,revision)=>'skill-v1__'+seasonId.length+'_'+seasonId+'__'+studentId+'__'+revision;
const eventRef=(store,db,studentId,seasonId,revision)=>store.doc(db,'activityLogs',eventId(studentId,seasonId,revision));
const basicLevels=levels=>Object.fromEntries(Object.entries(levels).filter(([key])=>key!=='autonomy'));

function eventRecord(data,studentId,seasonId,revision){
  if(!data||data.action!=='skill-development-v1'||data.skillStudentId!==studentId||data.skillSeasonId!==seasonId||data.skillRevision!==revision||!data.skillRecord)throw Error('Registro de histórico inválido.');
  const record=validateSkills(data.skillRecord);
  return {revision,updatedAt:data.createdAt??null,levels:record.levels,evidence:record.evidence,legacyPrior:data.legacyPrior};
}

export function subscribeTeamSkills({db, studentId, seasonId, includeHistory=false,confirmedOnly=false,onUnconfirmed=()=>{},onData, onError, store=adapter}) {
  if(!validId(studentId)||!validId(seasonId)) throw Error('Selecione integrante e temporada válidos.');
  let active=true,generation=0;
  const ref=store.doc(db,'students',studentId,'skillDevelopment',seasonId);
  const receive=async snapshot=>{
    const current=++generation;
    try{
      if(!active)return;
      if(confirmedOnly&&(snapshot.metadata?.fromCache||snapshot.metadata?.hasPendingWrites)){onUnconfirmed();return;}
      if(snapshot.metadata?.hasPendingWrites)return;
      if(!snapshot.exists()){onData(null);return;}
      const data=snapshot.data();
      if(data.seasonId!==seasonId||data.studentId!==studentId||!Number.isInteger(data.revision)||data.revision<1)throw Error('Registro inválido.');
      let result={...validateSkills(data),revision:data.revision,updatedAt:data.updatedAt??null,history:[]};
      if(includeHistory){
        // Deterministic direct reads: no new collection/index/rule, and never called for students.
        // An immutable generic activity event is written in the same transaction as each snapshot.
        const revision=data.revision;
        const versions=Array.from({length:Math.min(SKILL_HISTORY_LIMIT+1,revision)},(_,i)=>revision-Math.min(SKILL_HISTORY_LIMIT,revision-1)+i);
        const records=await Promise.all(versions.map(async version=>{
          const row=(await store.getDoc(eventRef(store,db,studentId,seasonId,version))).data();
          return row?eventRecord(row,studentId,seasonId,version):null;
        }));
        const latest=records.at(-1);
        const history=records.slice(0,-1).filter(Boolean);
        const first=records.find(Boolean);
        if(first?.legacyPrior&&!history.some(item=>item.revision===first.legacyPrior.revision)){
          const old=first.legacyPrior;
          if(Number.isInteger(old.revision)&&old.revision===first.revision-1&&old.levels)history.unshift({revision:old.revision,updatedAt:old.updatedAt??null,levels:old.levels,evidence:''});
        }
        result={...result,levels:{...result.levels,autonomy:latest?.levels.autonomy??'unobserved'},evidence:latest?.evidence??'',history:history.slice(-SKILL_HISTORY_LIMIT)};
      }
      if(active&&generation===current)onData(result);
    }catch(error){if(active&&generation===current)onError(error);}
  };
  const fail=error=>{generation++;if(active)onError(error);};
  const unsubscribe=confirmedOnly?store.onSnapshot(ref,{includeMetadataChanges:true},receive,fail):store.onSnapshot(ref,receive,fail);
  return ()=>{active=false;generation++;unsubscribe?.();};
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
    const revision=expectedRevision+1;
    const historyRef=eventRef(store,db,studentId,seasonId,revision);
    if((await tx.get(historyRef)).exists())throw Error('Já há um registro dessa revisão. Reabra a trilha.');
    const previousEvent=before?(await tx.get(eventRef(store,db,studentId,seasonId,expectedRevision))).data():null;
    const stamp=store.serverTimestamp();
    // Preserve exactly the published legacy shape, visible only to the coach and student owner.
    tx.set(ref,{levels:basicLevels(clean.levels),strength:clean.strength,nextStep:clean.nextStep,goal:clean.goal,rotation:clean.rotation,studentId,seasonId,revision,updatedAt:stamp});
    // Private coaching observation metadata never appears in the student projection.
    tx.set(historyRef,{category:'team',action:'skill-development-v1',title:'Desenvolvimento individual atualizado',detail:'Registro reservado ao técnico.',actorName:'Técnico',seasonId,createdAt:stamp,
      skillSeasonId:seasonId,skillStudentId:studentId,skillRevision:revision,skillRecord:clean,
      ...((before&&!previousEvent)?{legacyPrior:{revision:before.revision,updatedAt:before.updatedAt??null,levels:before.levels}}:{})});
    return revision;
  });
}
