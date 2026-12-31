import { useEffect, useState } from 'react';
import { missionTestStore } from '../services/missionTests';

export default function useDossierMissionTests({db,user,seasonId,enabled,store=missionTestStore}){
 const [attempt,setAttempt]=useState(0);
 const [result,setResult]=useState(null);
 const scope=JSON.stringify([user?.uid,user?.type,seasonId,attempt]);
 const active=enabled&&user?.type==='admin'&&Boolean(seasonId)&&(db||store!==missionTestStore);
 useEffect(()=>{
  if(!active)return;
  let live=true;
  const fail=()=>{if(live)setResult({scope,ready:false,error:true});};
  let stop;
  try{stop=store.subscribe({db,user,seasonId,onData:snapshot=>{if(live)setResult({...snapshot,scope});},onError:fail});}catch{fail();}
  return ()=>{live=false;stop?.();};
 },[active,db,scope,store,seasonId,user?.uid,user?.type]);
 return {snapshot:active&&result?.scope===scope?result:null,retry:()=>setAttempt(value=>value+1)};
}
