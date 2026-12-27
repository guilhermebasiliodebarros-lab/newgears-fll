// Fake UI fixture only; no real login, Firebase, password storage or email.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import LoginScreen from '../../src/components/LoginScreen';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';
import { useVisualTheme } from '../../src/hooks/useVisualTheme';
function Fixture(){
 const [theme,toggleTheme]=useVisualTheme();
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[state,setState]=useState('login'),[info,setInfo]=useState('');
 return <LoginScreen key={state} username={username} password={password} onUsernameChange={setUsername} onPasswordChange={setPassword} onSubmit={(e,email)=>{e.preventDefault();setInfo(email?'Ativação fictícia':'Login fictício: '+username);setPassword('');if(email)setState('alias');}}
   busy={false} info={info} theme={theme} onToggleTheme={toggleTheme} onPublicView={()=>{}}
   onGoogleSignIn={()=>setState('alias')} onPasswordRecovery={()=>setInfo('Recuperação fictícia')}
   onCreateAccount={()=>setState('verification')} pendingVerification={state==='verification'?{email:'teste@example.invalid'}:null}
   onCheckVerification={()=>setState('enroll')} onResendVerification={()=>setInfo('Reenvio fictício')} onCancelEnrollment={()=>setState('login')}
   pendingEnrollment={state==='enroll'?{name:'Aluno Fictício',email:'teste@example.invalid',passwordNeeded:false}:null}
   desiredUsername="ana.gears" onRequestEnrollment={()=>setInfo('Solicitação fictícia registrada')} 
   aliasPrompt={state==='alias'?{name:'Técnico fictício',email:'tecnico@example.invalid',passwordNeeded:true}:null}
   onClaimUsername={()=>{setInfo('Usuário fictício definido');setState('login');}} onSkipAlias={()=>setState('login')}/>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
