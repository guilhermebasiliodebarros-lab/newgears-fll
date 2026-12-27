import {useEffect,useState,useRef} from 'react';
import {db} from '../firebase';
import {readFamilySummary} from '../services/guardianCapability';
import {validFamilySecret,normalizeFamilyCode,validFamilyCode} from '../utils/guardianCapability';
import GuardianSummary from './GuardianSummary';
import {InterfaceButton} from './InterfacePrimitives';
import './GuardianPortal.css';
export default function GuardianCapability({secret}){
 const [code,setCode]=useState(''),[submitted,setSubmitted]=useState(''),[summary,setSummary]=useState(null),[status,setStatus]=useState(''),[attempt,setAttempt]=useState(0);
 const generation=useRef(0);
 useEffect(()=>{
  if(!validFamilySecret(secret)||!validFamilyCode(submitted))return;
  let active=true;
  const check=async()=>{const seq=++generation.current;setSummary(null);setStatus('Conferindo consulta…');try{const data=await readFamilySummary({db,secret,code:submitted});if(active&&seq===generation.current){setSummary(data);setStatus('');}}catch{if(active&&seq===generation.current){setSummary(null);setStatus('Consulta indisponível. Confira o código e solicite outro link ao técnico, se necessário.');}}};
  check();const timer=setInterval(()=>{if(document.visibilityState==='visible')check();},30000);
  const visibility=()=>{setSummary(null);if(document.visibilityState==='visible')check();else generation.current++;};
  window.addEventListener('focus',visibility);document.addEventListener('visibilitychange',visibility);
  return()=>{active=false;generation.current++;clearInterval(timer);window.removeEventListener('focus',visibility);document.removeEventListener('visibilitychange',visibility);};
 },[secret,submitted,attempt]);
 const close=()=>{generation.current++;setSubmitted('');setCode('');setSummary(null);setStatus('');};
 return <main className="newgears-workspace guardian-portal"><header className="guardian-portal__header"><div><p className="ng-eyebrow">NEW GEARS</p><h1>Acompanhamento familiar</h1><p>Consulta individual sem cadastro.</p></div><a className="ng-button" href="/">Voltar ao site da equipe</a></header>
 {!validFamilySecret(secret)?<section className="ng-panel"><h2>Link inválido</h2><p>Solicite um link e código individual ao técnico.</p></section>:<section className="ng-panel guardian-portal__login">
 {summary?<><InterfaceButton onClick={close}>Encerrar consulta</InterfaceButton><GuardianSummary summary={summary}/></>:<form onSubmit={e=>{e.preventDefault();const normalized=normalizeFamilyCode(code);if(!validFamilyCode(normalized)){setStatus('Confira o código de 8 caracteres.');return;}setSubmitted(normalized);setCode('');setAttempt(n=>n+1);}}><label htmlFor="family-code">Código recebido do técnico</label><input id="family-code" type="password" value={code} onChange={e=>setCode(e.target.value)} required maxLength={12} autoComplete="off"/><InterfaceButton variant="primary" type="submit">Consultar resumo</InterfaceButton>{submitted&&<InterfaceButton onClick={close}>Encerrar consulta</InterfaceButton>}</form>}
 {status&&<p role="status">{status}</p>}</section>}
 <p className="guardian-portal__privacy">Mantenha o link e o código em sigilo. Não há acesso aos registros internos nem a outros alunos.</p></main>;
}
