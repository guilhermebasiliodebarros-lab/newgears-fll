import { useState } from 'react';
import { validUsername } from '../services/usernameAccess';
const help='Use de 3 a 24 caracteres: letras, números, ponto, traço ou sublinhado.';
export default function UsernameAccessForm({mode,desiredUsername='',accountName='',passwordNeeded=false,onSubmit,onCancel,children}){
  const [name,setName]=useState(accountName);
  const [email,setEmail]=useState('');
  const [alias,setAlias]=useState(desiredUsername);
  const [password,setPassword]=useState('');
  const [confirm,setConfirm]=useState('');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const signup=mode==='signup',enroll=mode==='enroll',withPassword=signup||passwordNeeded;
  return <form className="ng-access__account-form" aria-busy={busy} onSubmit={async e=>{
    e.preventDefault();setError('');
    if(!validUsername(alias)){setError(help);return;}
    if(withPassword&&(password.length<8||password!==confirm)){setError('Use pelo menos 8 caracteres e confirme a mesma senha.');return;}
    setBusy(true);
    try{await onSubmit({name:name.trim(),email:email.trim(),username:alias,password});setPassword('');setConfirm('');}
    catch(e){setError(e.message||'Não foi possível continuar.');}finally{setBusy(false);}
  }}>
    {(signup||enroll)&&<><label htmlFor="new-name">Nome completo</label><input id="new-name" required minLength={3} maxLength={120} value={name} onChange={e=>setName(e.target.value)} className="newgears-login-input" autoComplete="name" /></>}
    <label htmlFor="new-alias">Escolha seu usuário</label><input id="new-alias" required value={alias} onChange={e=>setAlias(e.target.value.toLowerCase())} className="newgears-login-input" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="Ex.: ana.gears" maxLength={24} aria-describedby="alias-help" />
    <small id="alias-help" className="ng-access__help">{help}</small>
    {signup&&<><label htmlFor="new-email">E-mail para confirmação e recuperação</label><input id="new-email" type="email" required className="newgears-login-input" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} /></>}
    {withPassword&&<><label htmlFor="new-password">Escolha a senha</label><input id="new-password" type="password" required minLength={8} maxLength={128} className="newgears-login-input" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)}/><label htmlFor="new-confirm">Confirme a senha</label><input id="new-confirm" type="password" required minLength={8} maxLength={128} className="newgears-login-input" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></>}
    {error&&<p className="ng-access__error" role="alert">{error}</p>}
    <button type="submit" className="newgears-login-button" disabled={busy}>{busy?'Aguarde…':signup?'Criar minha conta':enroll?'Solicitar acesso à equipe':'Salvar meu usuário'}</button>
    {onCancel&&<button type="button" disabled={busy} className="text-sm text-cyan-200 underline" onClick={onCancel}>Voltar</button>}
    {children}
  </form>;
}
