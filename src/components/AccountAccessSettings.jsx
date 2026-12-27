import { useEffect, useId, useState } from 'react';
import { KeyRound, ShieldCheck, AlertCircle } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { accountPasswordError, configureAccountPassword, confirmAccountGoogle, readAccountAccess } from '../services/accountPassword';
import './AccountAccessSettings.css';

const apiDefault={read:readAccountAccess,configure:configureAccountPassword,confirm:confirmAccountGoogle};

export default function AccountAccessSettings({auth,account,api=apiDefault,onVerification=()=>window.location.reload()}){
  const [settings,setSettings]=useState(null),[state,setState]=useState('loading'),[error,setError]=useState(''),[notice,setNotice]=useState(''),[mode,setMode]=useState('configure'),[busy,setBusy]=useState(false),[requiresConfirm,setRequiresConfirm]=useState(false),[verified,setVerified]=useState(false),[retry,setRetry]=useState(0);
  const id=useId();
  useEffect(()=>{
    let active=true;
    setState('loading');setError('');
    api.read({auth,account}).then(result=>{if(active){setSettings(result);setState('ready');}}).catch(e=>{if(active){setState('error');setError(accountPasswordError(e));}});
    return()=>{active=false;};
  },[auth,account,api,retry]);
  const confirmGoogle=async()=>{
    setBusy(true);setError('');setNotice('');
    try{
      await api.confirm({auth,account});
      setRequiresConfirm(false);setNotice('Conta Google confirmada. Você pode definir a nova senha.');
    }catch(e){setError(accountPasswordError(e));}
    finally{setBusy(false);}
  };
  const submit=async e=>{
    e.preventDefault();if(busy||requiresConfirm)return;
    const form=e.currentTarget;
    const values=new FormData(form);
    const password=String(values.get('newPassword')||'');
    const confirmPassword=String(values.get('confirmPassword')||'');
    const username=settings?.username||String(values.get('username')||'');
    // Keep the password in this one operation only. Clear the visible inputs
    // immediately and never persist or print the password.
    form.reset();
    setBusy(true);setVerified(false);setError('');setNotice('');
    try{
      const result=await api.configure({auth,account,password,confirmPassword,username,mode});
      if(result.status==='reauth-required'){
        setRequiresConfirm(true);setNotice('O Firebase pede uma confirmação recente da sua identidade antes de mudar a senha.');
      }else if(result.status==='verification-required'){
        // The main authentication boundary will show the email confirmation
        // screen after reload; do not retain private workspace on an unverified account.
        onVerification(result);return;
      }else if(result.status==='verified'){
        setSettings(s=>({...s,username:result.username,hasPassword:true}));
        setVerified(true);setNotice('Login por usuário e senha validado. Você pode continuar usando o painel e entrar com esse usuário da próxima vez.');
      }else if(result.status==='changed-unverified'){
        setNotice('A nova senha foi salva, mas o login por usuário ainda não foi confirmado. Continue conectado pelo Google.');
        setError(result.message);
      }else{setError('Não foi possível confirmar o novo acesso.');}
    }catch(e){setError(accountPasswordError(e));}finally{setBusy(false);}
  };
  return <section className="ng-account-access" aria-labelledby={id+'title'}>
    <header><p className="ng-eyebrow"><KeyRound size={16}/> Conta pessoal</p><h2 id={id+'title'}>Acesso e senha</h2><p>Configure o nome de usuário e a senha da sua própria conta. Nenhum cadastro, papel ou dado da equipe será alterado.</p></header>
    {state==='loading'&&<p role="status">Conferindo seu acesso…</p>}
    {error&&<p className="ng-error" role="alert"><AlertCircle size={16}/>{error}</p>}
    {state==='error'&&<InterfaceButton onClick={()=>setRetry(x=>x+1)}>Tentar novamente</InterfaceButton>}
    {state==='ready'&&<><div className="ng-account-access__identity"><span>Usuário registrado</span><strong>{settings.username||'Ainda não definido'}</strong><small>{account?.email}</small></div>
      <p className="ng-status-note">Você pode continuar entrando pelo Google, mesmo depois de definir uma senha. Use uma senha nova e exclusiva, que não tenha sido compartilhada em mensagens.</p>
      <div className="ng-account-access__modes" role="group" aria-label="Opções de senha">
        <InterfaceButton disabled={busy} aria-pressed={mode==='configure'} onClick={()=>{setMode('configure');setError('');setNotice('');setVerified(false);}}>Definir nova senha</InterfaceButton>
        {settings.hasPassword&&<InterfaceButton disabled={busy} aria-pressed={mode==='test'} onClick={()=>{setMode('test');setError('');setNotice('');setVerified(false);setRequiresConfirm(false);}}>Testar senha atual</InterfaceButton>}
      </div>
      {notice&&<p role="status" className={verified?'ng-account-access__success':'ng-status-note'}>{verified&&<ShieldCheck size={18}/>}{notice}</p>}
      {requiresConfirm&&<div className="ng-account-access__confirm">{settings.hasGoogle?<InterfaceButton variant="primary" disabled={busy} onClick={confirmGoogle}>Confirmar conta Google</InterfaceButton>:<p>Confirme sua identidade entrando novamente pelo método da sua conta antes de alterar a senha.</p>}</div>}
      <form key={mode} className="ng-account-access__form" onSubmit={submit}>
        {!settings.username&&<label htmlFor={id+'username'}>Escolha seu usuário<input id={id+'username'} name="username" autoComplete="username" required minLength={3} maxLength={24} disabled={busy||requiresConfirm}/></label>}
        <label htmlFor={id+'password'}>{mode==='configure'?'Nova senha':'Senha atual'}<input id={id+'password'} name="newPassword" type="password" autoComplete={mode==='configure'?'new-password':'current-password'} minLength={mode==='configure'?8:1} maxLength={128} required disabled={busy||requiresConfirm}/></label>
        {mode==='configure'&&<label htmlFor={id+'confirm'}>Confirme a nova senha<input id={id+'confirm'} name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required disabled={busy||requiresConfirm}/></label>}
        <InterfaceButton type="submit" variant="primary" disabled={busy||requiresConfirm}>{busy?'Validando acesso…':mode==='configure'?'Salvar e testar login':'Testar login sem sair'}</InterfaceButton>
      </form>
      <small>O teste confere a senha no Firebase e verifica o mesmo nome de usuário no site. Você não precisa encerrar sua sessão para testar.</small>
    </>}
  </section>;
}
