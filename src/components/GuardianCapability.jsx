import {useEffect,useState,useRef} from 'react';
import {db} from '../firebase';
import {readFamilySummary} from '../services/guardianCapability';
import {validFamilySecret} from '../utils/guardianCapability';
import GuardianSummary from './GuardianSummary';
import {InterfaceButton} from './InterfacePrimitives';
import './GuardianPortal.css';
export default function GuardianCapability({secret,demoSummary=null}){
 const [result,setResult]=useState(null),[status,setStatus]=useState(''),[attempt,setAttempt]=useState(0),[closed,setClosed]=useState(null);
 const generation=useRef(0);
 const summary=result?.secret===secret?result.summary:null;
 useEffect(()=>{
  if(!validFamilySecret(secret)||closed===secret)return;
  let active=true;
  const check=async()=>{const seq=++generation.current;setResult(null);setStatus('Conferindo consulta…');try{const data=demoSummary??await readFamilySummary({db,secret});if(active&&seq===generation.current){setResult({secret,summary:data});setStatus('');}}catch{if(active&&seq===generation.current){setResult(null);setStatus('Consulta indisponível. Solicite outro link ao técnico, se necessário.');}}};
  check();const timer=setInterval(()=>{if(document.visibilityState==='visible')check();},30000);
  const visibility=()=>{setResult(null);if(document.visibilityState==='visible')check();else generation.current++;};
  window.addEventListener('focus',visibility);document.addEventListener('visibilitychange',visibility);
  return()=>{active=false;generation.current++;clearInterval(timer);window.removeEventListener('focus',visibility);document.removeEventListener('visibilitychange',visibility);};
 },[secret,closed,attempt,demoSummary]);
 const close=()=>{generation.current++;setClosed(secret);setResult(null);setStatus('Consulta encerrada.');};
 return <main className="newgears-workspace guardian-portal"><header className="guardian-portal__header"><div><p className="ng-eyebrow">NEW GEARS</p><h1>Acompanhamento familiar</h1><p>Consulta individual sem cadastro.</p></div><a className="ng-button" href={demoSummary?"/previa-2027/":"/"}>{demoSummary?"Voltar à prévia do técnico":"Voltar ao site da equipe"}</a></header>
 {demoSummary&&<p className="ng-status-note" role="note">Ambiente de teste: aluno e informações completamente fictícios. Nenhum dado real foi consultado.</p>}
 {!validFamilySecret(secret)?<section className="ng-panel"><h2>Link inválido</h2><p>Solicite um link individual ao técnico.</p></section>:<section className="ng-panel guardian-portal__login">
 {summary?<><div className="guardian-portal__actions"><InterfaceButton onClick={()=>{setResult(null);setAttempt(n=>n+1);}}>Atualizar resumo</InterfaceButton><InterfaceButton onClick={close}>Encerrar consulta</InterfaceButton></div><GuardianSummary summary={summary} demo={Boolean(demoSummary)}/></>:<>{closed===secret?<InterfaceButton onClick={()=>{setClosed(null);setAttempt(n=>n+1);}}>Reabrir consulta</InterfaceButton>:<><InterfaceButton onClick={()=>setAttempt(n=>n+1)}>Tentar novamente</InterfaceButton><InterfaceButton onClick={close}>Encerrar consulta</InterfaceButton></>}</>}
 {status&&<p role="status">{status}</p>}</section>}
 <p className="guardian-portal__privacy">Qualquer pessoa que receber este link poderá consultar o resumo. Não o encaminhe. Não há acesso aos registros internos ou a outros alunos.</p></main>;
}
