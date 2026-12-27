import VisualThemeToggle from './VisualThemeToggle';
import { useEffect, useState } from 'react';
import { ArrowRight, Bot, Check, ChevronDown, Code2, Eye, EyeOff, Globe2, HeartHandshake, Lightbulb, Loader2, LockKeyhole, UserRound } from 'lucide-react';
import LogoNewGears from './LogoNewGears';
import RoboticsFieldIllustration from './RoboticsFieldIllustration';
import { usernameAccess } from '../services/usernameAccess';
import UsernameAccessForm from './UsernameAccessForm';
import './LoginScreen.css';

export default function LoginScreen({ username, password, onUsernameChange, onPasswordChange, onSubmit, busy, error, info, onGoogleSignIn, onPasswordRecovery, onPublicView, theme, onToggleTheme,pendingEnrollment,onRequestEnrollment,onCancelEnrollment,pendingVerification,aliasPrompt,desiredUsername,onCreateAccount,onCheckVerification,onResendVerification,onClaimUsername,onSkipAlias }) {
  const [showPassword, setShowPassword] = useState(false);
  const [mode,setMode]=useState('login');
  const [registrationOpen,setRegistrationOpen]=useState(false);
  useEffect(()=>{let active=true;usernameAccess('status').then(r=>{if(active)setRegistrationOpen(r.signupOpen===true);}).catch(()=>{});return()=>{active=false;};},[]);
  const [activationEmail,setActivationEmail]=useState('');
  const [recoveryEmail,setRecoveryEmail]=useState('');
  const [enrollmentError,setEnrollmentError]=useState('');
  const [enrollmentBusy,setEnrollmentBusy]=useState(false);
  return <main className="newgears-login-shell ng-entry">
    <a className="ng-entry__skip" href="#team-access">Ir para o acesso da equipe</a>
    <header className="ng-entry__header">
      <a className="ng-entry__brand" href="#" aria-label="New Gears, início"><span><LogoNewGears /></span><span><strong>NEW GEARS<span className="ng-entry__brand-dot">.</span></strong><small>ROBÓTICA · INOVAÇÃO · EQUIPE</small></span></a>
      <nav aria-label="Acesso rápido"><button type="button" className="ng-entry__public" aria-label="Conhecer a equipe" onClick={onPublicView}><Globe2 size={16} /><span>Conheça a equipe</span><ArrowRight size={15} /></button><VisualThemeToggle theme={theme} onToggleTheme={onToggleTheme} className="ng-entry__theme" compact /></nav>
    </header>
    <div className="ng-entry__layout">
      <section className="ng-entry__story" aria-labelledby="entry-title">
        <p className="ng-entry__eyebrow"><span />Pequenas peças. Grandes possibilidades.</p>
        <h1 id="entry-title">Ideias que movem.<br />Uma equipe que<br />{' '}<em>constrói o futuro.</em></h1>
        <p className="ng-entry__description">Entre um teste e uma descoberta, a gente aprende junto. Esta é a base da New Gears para transformar curiosidade em robótica.</p>
        <div className="ng-entry__field"><div className="ng-entry__field-heading"><span><span className="ng-entry__signal" />NOSSO JEITO DE APRENDER</span><span>NEW GEARS · LAB</span></div><RoboticsFieldIllustration /><div className="ng-entry__field-caption"><span><Check size={14} /> Planejar</span><span><Check size={14} /> Testar</span><span><Check size={14} /> Evoluir</span><span className="ng-entry__field-line" /></div></div>
      </section>
      <section id="team-access" className="newgears-login-card ng-access" aria-labelledby="access-title" tabIndex={-1}>
        <span className="ng-access__icon"><LockKeyhole size={23} /></span>
        <p className="ng-entry__eyebrow">ÁREA DA EQUIPE</p>
        <h2 id="access-title">Bom ter você na base.</h2>
        <p className="ng-access__intro">Seu próximo desafio começa aqui. Vamos nessa?</p>
        {pendingVerification ? <div className="ng-access__account-form">
          <p className="ng-access__help">Confirme o endereço {pendingVerification.email}. {pendingVerification.activation ? 'O vínculo da senha já foi realizado; esta etapa protege sua conta antes de salvar o usuário.' : 'O e-mail serve só para proteger e recuperar sua conta. Se você acabou de vincular uma senha, confirme novamente o endereço para concluir.'}</p>
          {enrollmentError&&<p role="alert" className="ng-access__error">{enrollmentError}</p>}
          <button className="newgears-login-button" disabled={enrollmentBusy} type="button" onClick={async()=>{setEnrollmentBusy(true);setEnrollmentError('');try{await onCheckVerification();}catch(e){setEnrollmentError(e.message);}finally{setEnrollmentBusy(false);}}}>Já confirmei meu e-mail</button>
          <button type="button" disabled={enrollmentBusy} className="text-sm text-cyan-200 underline" onClick={async()=>{setEnrollmentBusy(true);setEnrollmentError('');try{await onResendVerification();}catch{setEnrollmentError('Não foi possível reenviar agora. Aguarde e tente novamente.');}finally{setEnrollmentBusy(false);}}}>Reenviar confirmação</button>
          <button type="button" className="text-sm text-cyan-200 underline" onClick={onCancelEnrollment}>Trocar de conta</button>
        </div> : aliasPrompt ? <>
          <p className="ng-access__help">Olá, {aliasPrompt.name}! Seu e-mail já está vinculado ao seu perfil. Escolha o nome de usuário que vai usar para entrar daqui em diante, sem alterar seu vínculo com a equipe.</p>
          {aliasPrompt.unavailable&&<p className="ng-access__help">Não foi possível consultar seu usuário agora. Tente novamente ou continue com o acesso já autorizado.</p>}
          <UsernameAccessForm mode="alias" desiredUsername={desiredUsername} passwordNeeded={aliasPrompt.passwordNeeded} onSubmit={v=>onClaimUsername(v.username,v.password)}/>
          <button className="text-sm text-cyan-200 underline" type="button" onClick={onSkipAlias}>Continuar por agora</button>
        </> : pendingEnrollment ? <>
          <p className="ng-access__help">E-mail confirmado. O técnico precisa autorizar seu acesso após a seleção.</p>
          {pendingEnrollment.username ? <p className="ng-access__help">Seu usuário é <strong>{pendingEnrollment.username}</strong>. Aguarde a aprovação e entre novamente.</p> :
            <UsernameAccessForm mode="enroll" accountName={pendingEnrollment.name} desiredUsername={desiredUsername} passwordNeeded={pendingEnrollment.passwordNeeded} onSubmit={v=>onRequestEnrollment(v.name,v.username,v.password)} />}
          <button className="text-sm text-cyan-200 underline" type="button" onClick={onCancelEnrollment}>Sair / trocar de conta</button>
        </> : mode==='signup' ? <>
          <p className="ng-access__help">Crie sua conta após a seletiva. Seu acesso depende da validação do técnico; ninguém ganha acesso automático.</p>
          <UsernameAccessForm mode="signup" onSubmit={onCreateAccount} onCancel={()=>setMode('login')}/>
        </> : mode==='recovery' ? <form className="ng-access__account-form" onSubmit={async event=>{event.preventDefault();setEnrollmentBusy(true);try{await onPasswordRecovery(recoveryEmail);}finally{setEnrollmentBusy(false);}}}>
          <label htmlFor="recovery-email">E-mail cadastrado</label><input id="recovery-email" type="email" required className="newgears-login-input" autoComplete="email" value={recoveryEmail} onChange={e=>setRecoveryEmail(e.target.value)} />
          <button type="submit" className="newgears-login-button" disabled={enrollmentBusy}>Enviar instruções de recuperação</button>
          <button className="text-sm text-cyan-200 underline" type="button" onClick={()=>setMode('login')}>Voltar ao login</button>
        </form> : <form onSubmit={e=>onSubmit(e,mode==='activate'?activationEmail:'')} aria-busy={busy}>
          {mode==='activate'?<><p className="ng-access__help">Use esta opção apenas para ativar o usuário de uma conta antiga ou concluir a confirmação do cadastro.</p>
          <label htmlFor="team-username">E-mail da conta antiga</label><input id="team-username" name="email" type="email" value={activationEmail} onChange={e=>setActivationEmail(e.target.value)} disabled={busy} required autoComplete="email" className="newgears-login-input" /></>
          : <><label htmlFor="team-username">Seu usuário</label><p id="team-login-user-help" className="ng-access__user-help">Entre com seu nome de usuário, não com o e-mail.</p>
          <div className="ng-access__field"><UserRound size={18} aria-hidden="true" /><input id="team-username" name="username" className="newgears-login-input" type="text" value={username} onChange={(event) => onUsernameChange(event.target.value)} placeholder="Ex.: ana.gears" disabled={busy} required autoComplete="username" autoCapitalize="none" spellCheck={false} aria-invalid={Boolean(error)} aria-describedby={error ? 'team-login-user-help team-login-error' : 'team-login-user-help'} /></div></>}
          <label htmlFor="team-password">Sua senha</label>
          <div className="ng-access__field"><LockKeyhole size={18} aria-hidden="true" /><input id="team-password" name="password" className="newgears-login-input" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => onPasswordChange(event.target.value)} placeholder="Digite sua senha" disabled={busy} required autoComplete="current-password" aria-invalid={Boolean(error)} aria-describedby={error ? 'team-login-error' : undefined} /><button type="button" className="ng-access__reveal" disabled={busy} onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
          {error && <p id="team-login-error" className="ng-access__error" role="alert">{error}</p>}
          <button type="submit" className="newgears-login-button ng-access__submit" disabled={busy}>{busy ? <><Loader2 size={18} className="animate-spin" />Validando acesso…</> : <>{mode==='activate'?'Ativar minha conta':'Entrar na base'}<ArrowRight size={18} /></>}</button>
        </form>}
        {info && <p className="ng-access__help" role="status">{info}</p>}
        {!pendingEnrollment&&!pendingVerification&&!aliasPrompt && mode==='login'&&<div className="ng-access__account-links">
          <button type="button" className="newgears-login-button ng-access__secondary" disabled={busy||!registrationOpen} onClick={()=>setMode('signup')}>Criar minha conta</button>
          {!registrationOpen&&<p className="ng-access__help">O cadastro de novos integrantes será liberado pelo técnico após a seleção.</p>}
          <button type="button" disabled={busy} onClick={()=>setMode('recovery')} className="text-sm text-cyan-200 underline">Esqueci minha senha</button>
          <div className="ng-access__activate"><strong>Já tinha uma conta Google?</strong><p>Vincule sua conta antiga uma única vez para escolher seu usuário e senha. Isso não cria um novo cadastro.</p><button type="button" disabled={busy} onClick={onGoogleSignIn} className="ng-button ng-access__activate-button">Vincular conta Google existente <ArrowRight size={16}/></button><details className="ng-access__help"><summary>Ativar conta antiga ou recuperar usuário<ChevronDown size={15} /></summary><p>Se a conta anterior usava e-mail e senha, use esta opção.</p><button type="button" disabled={busy} className="text-sm text-cyan-200 underline" onClick={()=>setMode('activate')}>Ativar com e-mail e senha</button></details></div>
        </div>}
        {!pendingEnrollment&&!pendingVerification&&!aliasPrompt&&mode==='activate'&&<button type="button" disabled={busy} className="text-sm text-cyan-200 underline" onClick={()=>setMode('login')}>Voltar ao login por usuário</button>}
        <div className="ng-access__divider"><span />A curiosidade é para todos<span /></div>
        <button type="button" className="ng-access__guest" onClick={onPublicView}><Globe2 size={17} />Conhecer a equipe<ArrowRight size={15} /></button>
        <p className="ng-access__guest-note">Explore nossos projetos. Sem precisar entrar.</p>
      </section>
    </div>
    <footer className="ng-entry__footer"><p>Construir. Aprender. Compartilhar.</p><div>{[{ label: 'Robótica', icon: Bot }, { label: 'Programação', icon: Code2 }, { label: 'Inovação', icon: Lightbulb }, { label: 'Trabalho em equipe', icon: HeartHandshake }].map(({ label, icon: Icon }) => <span key={label}><Icon size={15} />{label}</span>)}</div><small>NEW GEARS · ALÉM DA TEMPORADA</small></footer>
  </main>;
}
