import { collection, doc, query, where, limit, onSnapshot, runTransaction } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { MISSION_TEST_KIND, MAX_MISSION_TRACKS, safeMissionId, updateMissionTrack, validateMissionTrack } from '../utils/missionTests.js';
const adapter={collection,doc,query,where,limit,onSnapshot,runTransaction};
const authorized=(user,seasonId)=>user?.type==='admin'&&safeMissionId(seasonId);
const prefix='mission-test-';
export const missionTestStore={
 subscribe({db,user,seasonId,onData,onError,store=adapter}){
  if(!authorized(user,seasonId)){onError(Error('Somente o técnico pode consultar a central privada.'));return()=>{};}
  const source=store.query(store.collection(db,'teamSeasons',seasonId,'workspace'),store.where('kind','==',MISSION_TEST_KIND),store.limit(MAX_MISSION_TRACKS+1));
  return store.onSnapshot(source,{includeMetadataChanges:true},snapshot=>{
   try{
    const ready=!snapshot.metadata.fromCache&&!snapshot.metadata.hasPendingWrites;
    if(!ready){onData({ready:false,tracks:[],partial:false});return;}
    const docs=snapshot.docs.slice(0,MAX_MISSION_TRACKS);
    const tracks=docs.map(item=>{
     if(!item.id.startsWith(prefix))throw Error('Identificação de registro inválida.');
     return validateMissionTrack(item.data(),{seasonId,trackId:item.id.slice(prefix.length)});
    });
    if(new Set(tracks.map(row=>row.id)).size!==tracks.length)throw Error('Registros duplicados.');
    onData({ready:true,tracks,partial:snapshot.docs.length>MAX_MISSION_TRACKS});
   }catch(error){onError(error);}
  },onError);
 },
 async save({db,user,seasonId,trackId,expectedRevision,input,store=adapter,now}){
  if(!authorized(user,seasonId)||!safeMissionId(trackId))throw Error('Somente o técnico pode salvar testes da temporada ativa.');
  const ref=store.doc(db,'teamSeasons',seasonId,'workspace',prefix+trackId);
  return store.runTransaction(db,async tx=>{
   await assertActiveSeason(tx,db,seasonId,store);
   const previous=(await tx.get(ref)).data();
   const next=updateMissionTrack(previous,input,{seasonId,trackId,expectedRevision,now});
   tx.set(ref,next);
   return next;
  });
 }
};
