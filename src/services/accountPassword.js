import { EmailAuthProvider, GoogleAuthProvider, linkWithCredential, reauthenticateWithCredential, reauthenticateWithPopup, reload, sendEmailVerification, updatePassword } from 'firebase/auth';
import { usernameAccess, normalizeUsername, validUsername } from './usernameAccess.js';

const authOperations={
  current:auth=>auth.currentUser,
  reload,
  updatePassword,
  linkPassword:(account,password)=>linkWithCredential(account,EmailAuthProvider.credential(account.email,password)),
  checkPassword:(account,password)=>reauthenticateWithCredential(account,EmailAuthProvider.credential(account.email,password)),
  reauthenticateGoogle:account=>reauthenticateWithPopup(account,new GoogleAuthProvider()),
  confirmEmail:account=>sendEmailVerification(account),
  usernameAccess,
};
const sameAccount=(auth,account,operations)=>Boolean(account?.uid&&operations.current(auth)?.uid===account.uid);
const requireAccount=(auth,account,operations)=>{
  if(!sameAccount(auth,account,operations))throw Error('Sua sessão mudou. Abra novamente as configurações de acesso.');
};
const recentLogin=error=>error?.code==='auth/requires-recent-login';
export function accountPasswordError(error){
  const messages={
    'auth/invalid-credential':'O Firebase não aceitou essa senha. Use a opção Definir nova senha enquanto estiver conectado.',
    'auth/wrong-password':'O Firebase não aceitou essa senha. Use a opção Definir nova senha enquanto estiver conectado.',
    'auth/user-mismatch':'A conta escolhida é diferente da conta que está conectada. Nenhuma alteração foi feita.',
    'auth/weak-password':'A senha é muito fraca. Escolha uma nova senha mais forte.',
    'auth/password-does-not-meet-requirements':'Escolha uma senha que atenda aos requisitos de segurança.',
    'auth/popup-closed-by-user':'A confirmação do Google foi cancelada. Você continua conectado.',
    'auth/popup-blocked':'Permita a janela de confirmação do Google no navegador.',
    'auth/credential-already-in-use':'Já existe um vínculo com outra conta. Não crie outro cadastro; procure o técnico.',
    'auth/email-already-in-use':'O e-mail está associado a outra conta. Não crie outro cadastro; procure o técnico.',
    'auth/network-request-failed':'Não foi possível conectar ao Firebase. Tente novamente.',
    'auth/too-many-requests':'Muitas tentativas. Aguarde alguns minutos.',
  };
  return messages[error?.code]|| (String(error?.code||'').startsWith('auth/')?'O Firebase não concluiu a operação. Continue usando o seu acesso atual.':error?.status===429?'Muitas tentativas. Aguarde alguns minutos.':error?.status===503?'O acesso por usuário está temporariamente indisponível.':error?.message||'Não foi possível concluir. Nenhuma permissão foi alterada.');
}

export async function readAccountAccess({auth,account,operations=authOperations}){
  requireAccount(auth,account,operations);
  if(!account.emailVerified)throw Error('Confirme o seu e-mail antes de configurar a senha.');
  const result=await operations.usernameAccess('my',{},account);
  requireAccount(auth,account,operations);
  return {username:result.username||'',hasPassword:account.providerData?.some(p=>p.providerId==='password')===true,hasGoogle:account.providerData?.some(p=>p.providerId==='google.com')===true};
}

export async function confirmAccountGoogle({auth,account,operations=authOperations}){
  requireAccount(auth,account,operations);
  if(!account.providerData?.some(p=>p.providerId==='google.com'))throw Error('Essa conta não possui um vínculo Google. Entre novamente pelo método original.');
  await operations.reauthenticateGoogle(account);
  requireAccount(auth,account,operations);
  await operations.reload(account);
  requireAccount(auth,account,operations);
  if(!account.emailVerified)throw Error('Seu e-mail precisa estar confirmado.');
}

export async function configureAccountPassword({auth,account,password,confirmPassword,username='',mode='configure',operations=authOperations}){
  requireAccount(auth,account,operations);
  if(!account.emailVerified)throw Error('Confirme o seu e-mail antes de configurar a senha.');
  if(!['configure','test'].includes(mode))throw Error('Ação inválida.');
  if(typeof password!=='string'||password.length>128||password.length<(mode==='configure'?8:1))throw Error(mode==='configure'?'Escolha uma senha de 8 a 128 caracteres.':'Digite sua senha.');
  if(mode==='configure'&&password!==confirmPassword)throw Error('As duas senhas precisam ser iguais.');
  const initial=await operations.usernameAccess('my',{},account);
  requireAccount(auth,account,operations);
  const alias=initial.username||normalizeUsername(username);
  if(!validUsername(alias))throw Error('Escolha um usuário válido antes de continuar.');
  const hasPassword=account.providerData?.some(p=>p.providerId==='password');
  let changed=false;
  if(mode==='configure'){
    try{
      if(hasPassword)await operations.updatePassword(account,password);
      else await operations.linkPassword(account,password);
      changed=true;
    }catch(error){
      if(recentLogin(error))return {status:'reauth-required'};
      throw error;
    }
    requireAccount(auth,account,operations);
    try{await operations.reload(account);}catch(error){
      requireAccount(auth,account,operations);
      if(!account.emailVerified)return {status:'verification-required',sent:false};
      return {status:'changed-unverified',username:alias,message:accountPasswordError(error)};
    }
    requireAccount(auth,account,operations);
    if(!account.emailVerified){
      let sent=false;try{await operations.confirmEmail(account);sent=true;}catch{}
      return {status:'verification-required',sent};
    }
  }else if(!hasPassword){
    throw Error('Esta conta ainda não tem um método de senha vinculado. Defina uma nova senha.');
  }
  // Exercise the direct Firebase password method on the currently authenticated
  // UID. This never signs out, creates an account, or changes roles.
  try{
    await operations.checkPassword(account,password);
    requireAccount(auth,account,operations);
    await operations.reload(account);
    requireAccount(auth,account,operations);
    if(!account.emailVerified)return {status:'verification-required',sent:false};
    const mine=await operations.usernameAccess('my',{},account);
    requireAccount(auth,account,operations);
    if(!mine.username)await operations.usernameAccess('claim',{username:alias},account);
    else if(mine.username!==alias)throw Error('O vínculo do usuário foi alterado. Abra as configurações novamente.');
    requireAccount(auth,account,operations);
    // Exercise the production username/password gateway too, without exposing
    // the submitted secret or the user's email outside its ordinary login path.
    const resolved=await operations.usernameAccess('login',{username:alias,password});
    requireAccount(auth,account,operations);
    if(String(resolved.email||'').trim().toLowerCase()!==String(account.email||'').trim().toLowerCase())throw Error('O login retornou outra conta. A sessão original foi preservada.');
    return {status:'verified',username:alias,changed};
  }catch(error){
    requireAccount(auth,account,operations);
    if(changed)return {status:'changed-unverified',username:alias,message:accountPasswordError(error)};
    throw error;
  }
}
