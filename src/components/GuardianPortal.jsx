import {useEffect,useState} from 'react';
import {onAuthStateChanged,signInWithEmailAndPassword,signInWithPopup,GoogleAuthProvider,signOut,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,reload} from 'firebase/auth';
import { ShieldCheck, LogOut, RefreshCw } from 'lucide-react';
import {auth,db} from '../firebase';
import {readGuardianPortal} from '../services/guardianPortal';
import {validPortalId} from '../utils/guardianPortal';
import GuardianSummary from './GuardianSummary';
import {InterfaceButton} from './InterfacePrimitives';
import './GuardianPortal.css';
export default function GuardianPortal({id}){
 const [account,setAccount]=useState(undefined),[verified,setVerified]=useState(false),[summary,setSummary]=useState(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[mode,setMode]=useState('login'),[attempt,setAttempt]=useState(0);
 useEffect(()=>onAuthStateChanged(auth,user=>{setAccount(user||null);setVerified(user?.emailVerified===true);setSummary(null);setStatus('');setPassword('');}),[]);
 useEffect(()=>{
  if(!account||!verified||!validPortalId(id))return;
  let active=true,generation=0;
  async function check(){
   const seq=++generation;
   try{const result=await readGuardianPortal({db,id});if(active&&seq===generation&&auth.currentUser?.uid===account.uid){setSummary(result);setStatus('');}}catch{if(active&&seq===generation&&auth.currentUser?.uid===account.uid){setSummary(null);setStatus('Não foi possível confirmar o acesso ao resumo. Confira se este é o e-mail autorizado, se a temporada está ativa e se há conexão.');}}
  }
  check();const timer=setInterval(()=>{if(document.visibilityState==='visible')check();},30000);
  const focus=()=>{setSummary(null);check();};window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{active=false;generation++;clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
 },[account,verified,id,attempt]);
 async function action(work){setBusy(true);setStatus('');try{await work();}catch{setStatus('Não foi possível concluir. Confira os dados e sua conexão.');}finally{setBusy(false);setPassword('');}}
 const refresh=()=>action(async()=>{if(auth.currentUser){await reload(auth.currentUser);await auth.currentUser.getIdToken(true);setVerified(auth.currentUser.emailVerified);setAttempt(value=>value+1);}});
 const leave=()=>action(()=>signOut(auth));
 const valid=validPortalId(id);
 return <main className="newgears-workspace guardian-portal">
  <header className="guardian-portal__header"><div><p className="ng-eyebrow"><ShieldCheck size={18}/>NEW GEARS</p><h1>Portal privado de acompanhamento</h1><p>Famílias e gestão escolar autorizadas pelo técnico.</p></div><a className="ng-button" href="/">Voltar ao site da equipe</a></header>
  {!valid?<section className="ng-panel"><h2>Link inválido</h2><p>Solicite ao técnico o link privado de acompanhamento.</p></section>:account===undefined?<p role="status">Conferindo sessão…</p>:!account?<section className="ng-panel guardian-portal__login">
    <h2>{mode==='signup'?'Criar conta de acompanhamento':mode==='reset'?'Recuperar senha':'Entrar no portal'}</h2>
    <p>Use exatamente o e-mail autorizado pelo técnico. Criar uma conta não concede acesso ao aluno.</p>
    <form onSubmit={event=>{event.preventDefault();action(async()=>{
     if(mode==='signup'){const result=await createUserWithEmailAndPassword(auth,email.trim(),password);await sendEmailVerification(result.user);setStatus('Confirme seu e-mail antes de acessar.');}
     else if(mode==='reset'){await sendPasswordResetEmail(auth,email.trim());setStatus('Se a conta estiver disponível, instruções serão enviadas ao e-mail.');}
     else await signInWithEmailAndPassword(auth,email.trim(),password);
    });}}>
     <label htmlFor="portal-email">E-mail autorizado</label><input id="portal-email" type="email" required maxLength={254} autoComplete="email" value={email} onChange={event=>setEmail(event.target.value)}/>
     {mode!=='reset'&&<><label htmlFor="portal-password">Senha</label><input id="portal-password" type="password" required minLength={mode==='signup'?8:1} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={event=>setPassword(event.target.value)}/></>}
     <InterfaceButton type="submit" variant="primary" disabled={busy}>{mode==='signup'?'Criar conta e confirmar e-mail':mode==='reset'?'Solicitar recuperação':'Entrar com e-mail e senha'}</InterfaceButton>
    </form>
    {mode==='login'?<div className="guardian-portal__actions"><InterfaceButton disabled={busy} onClick={()=>action(()=>signInWithPopup(auth,new GoogleAuthProvider()))}>Entrar com Google</InterfaceButton><InterfaceButton disabled={busy} onClick={()=>setMode('signup')}>Criar conta de acompanhamento</InterfaceButton><InterfaceButton disabled={busy} onClick={()=>setMode('reset')}>Esqueci a senha</InterfaceButton></div>:<InterfaceButton disabled={busy} onClick={()=>setMode('login')}>Voltar ao login</InterfaceButton>}
  </section>:!verified?<section className="ng-panel guardian-portal__login"><h2>Confirme seu e-mail</h2><p>O acesso exige um e-mail verificado. Confira sua caixa de entrada; depois volte aqui.</p><div className="guardian-portal__actions"><InterfaceButton disabled={busy} onClick={refresh}>Já confirmei meu e-mail</InterfaceButton><InterfaceButton disabled={busy} onClick={()=>action(async()=>{await sendEmailVerification(account);setStatus('Solicitação de confirmação enviada.');})}>Solicitar confirmação</InterfaceButton><InterfaceButton disabled={busy} onClick={leave}>Sair</InterfaceButton></div></section>:<><div className="guardian-portal__actions guardian-portal__session"><span>Conta: {account.email}</span><InterfaceButton disabled={busy} onClick={()=>{setSummary(null);setAttempt(value=>value+1);}}><RefreshCw size={16}/>Atualizar</InterfaceButton><InterfaceButton disabled={busy} onClick={leave}><LogOut size={16}/>Sair ou trocar conta</InterfaceButton></div>{summary?<GuardianSummary summary={summary}/>:!status&&<p role="status">Validando autorização do resumo…</p>}</>}
  {status&&<p role="status" className="ng-status-note">{status}</p>}
  <p className="guardian-portal__privacy">Este portal não dá acesso ao sistema interno, aos arquivos, avaliações detalhadas, fotos, motivos de ocorrências ou dados de outros alunos.</p>
 </main>;
}
