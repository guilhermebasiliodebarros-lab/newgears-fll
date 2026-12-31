import { useEffect, useState } from 'react';
import { collection, collectionGroup, doc, getDocFromServer, getDocsFromServer, query, where, limit } from 'firebase/firestore';
import { buildRadarSource } from '../utils/rubricRadar';
import { buildDossierSource } from '../utils/tournamentDossier';
const STEP=40, MAX_CAP=200;
const definitions = [
 ['robot','robotVersions'], ['attachment','attachments'], ['test','score_history'], ['diary','logbook',true],
 ['document','weeklyReports'], ['prototype','prototypeIterations'], ['code','codeSnippets'], ['training','trainingAssessments'], ['decision','engineering-decisions'],
];
export default function useRubricRadarSources({db,seasonId,user,enabled,forDossier=false}) {
 const [result,setResult]=useState(null),[attempt,setAttempt]=useState(0),[cap,setCap]=useState(STEP);
 const scope=JSON.stringify([seasonId,user?.uid,user?.type,attempt,cap,forDossier]);
 const active=!!(db&&seasonId&&user?.type==='admin'&&enabled);
 useEffect(()=>{
  if(!active)return;
  let live=true;
  const project=forDossier?buildDossierSource:buildRadarSource;
  Promise.all(definitions.map(async ([kind,name,group])=>{
   try {
    if(kind==='decision'){
     const record=await getDocFromServer(doc(db,'teamSeasons',seasonId,'workspace',name));
     const raw=record.data();
     if(raw&&raw.seasonId!==seasonId)return {kind,error:true,sources:[]};
     const entries=Array.isArray(raw?.entries)?raw.entries:[];
     return {kind,sources:entries.slice(0,cap).map(item=>project(kind,{...item,seasonId,path:record.ref.path+'/'+item.id},seasonId)).filter(Boolean),truncated:entries.length>cap};
    }
    const source=kind==='training'?collection(db,'seasonManagement',seasonId,name):group?collectionGroup(db,name):collection(db,name);
    const q=kind==='training'?query(source,limit(cap+1)):query(source,where('seasonId','==',seasonId),limit(cap+1));
    let snapshot, fallback=null;
    try { snapshot=await getDocsFromServer(q); }
    catch(error){
     // A filter on a collection group may require an additional group-scope
     // index. Fall back to each student's own collection (ordinary single-field
     // season index), bounded and still restricted to the active season.
     if(kind!=='diary'||error.code!=='failed-precondition')throw error;
     const roster=await getDocsFromServer(query(collection(db,'students'),limit(41)));
     const ids=roster.docs.slice(0,40).map(item=>item.id);
     const perStudent=Math.max(2,Math.ceil(cap/Math.max(1,ids.length)));
     const groups=await Promise.all(ids.map(id=>getDocsFromServer(query(collection(db,'students',id,'logbook'),where('seasonId','==',seasonId),limit(perStudent+1)))));
     const entries=groups.flatMap(result=>result.docs.slice(0,perStudent));
     fallback={docs:entries.slice(0,cap),truncated:roster.size>ids.length||groups.some(result=>result.size>perStudent)||entries.length>cap};
    }
    const docs=fallback?.docs||snapshot.docs.slice(0,cap);
    const sources=docs.flatMap(doc=>{
     const raw={...doc.data(),id:doc.id,path:doc.ref.path};
     if(kind==='training'){
      const blocks=forDossier?['first','second','result']:['first','second'];
      const sources=blocks.flatMap(block=>raw.evidence?.[block]?[project(kind,{...raw.evidence[block],id:doc.id,path:doc.ref.path+'/'+block,seasonId,date:raw.date,...(forDossier?{photoPath:doc.ref.path+'/photos/'+block}:{})},seasonId)]:[]);
      if(forDossier&&raw.presentation)sources.push(project('presentation',{...raw,seasonId},seasonId));
      return sources;
     }
     return [project(kind,raw,seasonId)];
    }).filter(Boolean);
    return {kind,sources,truncated:fallback?.truncated??snapshot.size>cap};
   }catch{return {kind,error:true,sources:[]};}
  })).then(rows=>{if(live)setResult({scope,sources:rows.flatMap(row=>row.sources),unavailable:rows.filter(row=>row.error).map(row=>row.kind),truncated:rows.filter(row=>row.truncated).map(row=>row.kind)});});
  return ()=>{live=false};
 },[db,scope,active,seasonId,cap,forDossier]);
 const current=result?.scope===scope&&active?result:null;
 return {sources:current?.sources||[],...(forDossier?{dossierSources:current?.sources||[]}:{ }),loaded:Boolean(current),loading:active&&!current,unavailable:current?.unavailable||[],truncated:current?.truncated||[],limit:cap,canLoadMore:cap<MAX_CAP,loadMore:()=>setCap(value=>Math.min(MAX_CAP,value+STEP)),refresh:()=>setAttempt(value=>value+1)};
}
