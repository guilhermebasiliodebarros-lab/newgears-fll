import { firestoreDocumentURL, decodeDocument } from '../reports/firebase.js';
import { resolveSecuritySession } from '../../src/utils/securitySession.js';

const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const normalize=v=>String(v||'').trim().toLowerCase();
const username=v=>typeof v==='string' && /^[a-z0-9][a-z0-9._-]{2,23}$/.test(v) && !/[._-]{2}/.test(v);
const validEmail=v=>typeof v==='string' && v.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const encoder=new TextEncoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes));
const bytes=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
const project='gestao-new-gears';
const authService='https://identitytoolkit.googleapis.com/v1';
const denied=()=>response({error:'Usuário ou senha incorretos.'},401);
const unavailable=()=>response({error:'O acesso por usuário está temporariamente indisponível. Tente novamente.',code:'NG_AUTH_CONNECTION'},503);
const credentialFailures=new Set(['INVALID_LOGIN_CREDENTIALS','INVALID_PASSWORD','EMAIL_NOT_FOUND','USER_DISABLED','INVALID_EMAIL']);

async function keys(secret){
  const raw=bytes(secret);
  if(raw.length!==32)throw Error('key');
  return {
    envelope:await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']),
    limiter:await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign'])
  };
}
async function seal(key,email,uid){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const value=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(uid)},key,encoder.encode(email));
  return b64(iv)+'.'+b64(new Uint8Array(value));
}
async function unseal(key,encrypted,uid){
  const [a,b]=encrypted.split('.');
  return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(a),additionalData:encoder.encode(uid)},key,bytes(b)));
}
async function callFirebase(fetcher,apiKey,operation,body){
  return fetcher(authService+'/accounts:'+operation+'?key='+encodeURIComponent(apiKey),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    signal:AbortSignal.timeout(12000),redirect:'manual'
  });
}
async function getOwnDoc(fetcher,token,path){
  const res=await fetcher(firestoreDocumentURL(project,path),{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),redirect:'manual'});
  if(res.status===404||res.status===403)return null;
  if(!res.ok)throw Error('firestore');
  return decodeDocument(await res.json());
}
function readTokenClaims(token){
  // Untrusted until accounts:lookup below validates it with Firebase. Check
  // audience/issuer here as additional defense; never authorize from decoding.
  const parts=token.split('.');
  if(parts.length!==3)throw Error('jwt');
  const payload=parts[1].replace(/-/g,'+').replace(/_/g,'/');
  const claims=JSON.parse(new TextDecoder().decode(bytes(payload.padEnd(Math.ceil(payload.length/4)*4,'='))));
  const now=Math.floor(Date.now()/1000);
  if(claims.aud!==project||claims.iss!=='https://securetoken.google.com/'+project||typeof claims.sub!=='string'||!claims.sub||claims.sub.length>128||claims.sub.includes('/')||!Number.isFinite(claims.exp)||claims.exp<=now||!Number.isFinite(claims.auth_time)||claims.auth_time>now)throw Error('claims');
  return claims;
}
async function authorize(fetcher,apiKey,token,verify){
  const claims=await verify(token,project);
  if(claims.email_verified!==true||!validEmail(claims.email))throw Error('unverified');
  const res=await callFirebase(fetcher,apiKey,'lookup',{idToken:token});
  if(!res.ok)throw Error('lookup');
  const account=(await res.json()).users?.[0];
  if(!account||account.localId!==claims.sub||account.disabled||account.emailVerified!==true||normalize(account.email)!==normalize(claims.email)
    ||(account.validSince&&claims.auth_time<Number(account.validSince)))throw Error('account');
  return {uid:claims.sub,email:normalize(account.email),emailVerified:true};
}
async function canClaim(fetcher,token,account){
  const uid=encodeURIComponent(account.uid);
  const [verified,original]=await Promise.all([
    getOwnDoc(fetcher,token,'securityVerifiedMembers/'+uid),getOwnDoc(fetcher,token,'weeklyReportMembers/'+uid)
  ]);
  try{
    const user=resolveSecuritySession(account,verified,original);
    if(user.role==='admin')return true;
    const student=await getOwnDoc(fetcher,token,'students/'+encodeURIComponent(user.studentId));
    return Boolean(student&&student.status==='active');
  }catch{
    // A pending request was created under Firestore's coach-enabled enrollment
    // rules; a verified outsider cannot reserve an alias while enrollment is closed.
    const request=await getOwnDoc(fetcher,token,'studentEnrollmentRequests/'+uid);
    return request?.uid===account.uid&&request?.status==='pending'&&normalize(request.email)===account.email;
  }
}
async function rateLimit(db,key,ip,alias,now){
  // Pseudonymous buckets, no raw IP or password. Per IP plus IP+alias avoids
  // allowing an attacker on another network to lock one student's username.
  const window=Math.floor(now/300000);
  const pair=await crypto.subtle.sign('HMAC',key,encoder.encode(ip+'|'+alias));
  const address=await crypto.subtle.sign('HMAC',key,encoder.encode(ip+'|all'));
  const run=(k,max)=>db.prepare('INSERT INTO login_rate (bucket,window_id,count) VALUES (?1,?2,1) ON CONFLICT(bucket) DO UPDATE SET window_id=excluded.window_id,count=CASE WHEN login_rate.window_id=excluded.window_id THEN login_rate.count+1 ELSE 1 END WHERE login_rate.window_id<>excluded.window_id OR login_rate.count<?3 RETURNING count').bind(b64(new Uint8Array(k)),window,max).first();
  const a=await run(address,180);if(!a)return false;
  const b=await run(pair,10);if(!b)return false;
  // Opportunistic bounded stale-row cleanup, no new scheduled service.
  if(crypto.getRandomValues(new Uint8Array(1))[0]===0)await db.prepare('DELETE FROM login_rate WHERE bucket IN (SELECT bucket FROM login_rate WHERE window_id<?1 LIMIT 100)').bind(window-288).run();
  return true;
}
export async function handleUsernameAccess(request,env,{fetcher=fetch,verify=readTokenClaims,now=Date.now}={}){
  if(request.method!=='POST')return response({error:'Método indisponível.'},405);
  if(request.headers.get('Origin')!==new URL(request.url).origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return response({error:'Abra o painel para continuar.'},403);
  const db=env.USERNAME_DB,apiKey=env.VITE_API_KEY||env.FIREBASE_WEB_API_KEY;
  if(!db||!apiKey||!env.USERNAME_ALIAS_KEY)return unavailable();
  let data;
  try{
    if(Number(request.headers.get('Content-Length'))>4096)return response({error:'Pedido inválido.'},400);
    const raw=await request.text();if(raw.length>4096)return response({error:'Pedido inválido.'},400);
    data=JSON.parse(raw);
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error('data');
  }catch{return response({error:'Pedido inválido.'},400);}
  const action=data.action;
  const allow={status:[],login:['username','password'],my:[],claim:['username'],openRegistration:[],closeRegistration:[]};
  if(!Object.hasOwn(allow,action)||Object.keys(data).some(k=>k!=='action'&&!allow[action].includes(k)))return response({error:'Pedido inválido.'},400);
  let phase='config';
  try{
    const {envelope,limiter}=await keys(env.USERNAME_ALIAS_KEY);
    if(action==='status'){
      const window=await db.prepare('SELECT open_until FROM registration_window WHERE id=1').first();
      return response({configured:true,signupOpen:Number(window?.open_until||0)>now()});
    }
    if(action==='login'){
      const alias=normalize(data.username),password=data.password;
      if(!username(alias)||typeof password!=='string'||password.length<1||password.length>512)return denied();
      phase='rate';
      if(!await rateLimit(db,limiter,request.headers.get('CF-Connecting-IP')||'unknown',alias,now()))return response({error:'Muitas tentativas. Aguarde alguns minutos.'},429);
      phase='lookup';
      const row=await db.prepare('SELECT uid,email_cipher FROM login_aliases WHERE username=?1').bind(alias).first();
      // Never disclose an email or username existence without a correct password.
      const email=row?await unseal(envelope,row.email_cipher,row.uid):'not-registered-'+crypto.randomUUID()+'@example.invalid';
      phase='firebase';
      const result=await callFirebase(fetcher,apiKey,'signInWithPassword',{email,password,returnSecureToken:true});
      if(result.status===429)return response({error:'Muitas tentativas. Aguarde alguns minutos.'},429);
      if(!result.ok){
        // Do not misreport a service/configuration outage as a wrong password.
        // Every account, including unknown aliases, receives the same error for
        // Firebase credential failures; no identifier or upstream body is logged.
        const code=await result.json().then(body=>String(body.error?.message||'').split(' : ')[0]).catch(()=>'');
        if(result.status===400&&credentialFailures.has(code))return denied();
        if(code==='TOO_MANY_ATTEMPTS_TRY_LATER')return denied();
        console.warn('New Gears username access provider error',result.status);
        return unavailable();
      }
      const verified=await result.json();
      if(!row||verified.localId!==row.uid||normalize(verified.email)!==email)return denied();
      // Firebase SDK completes the supported sign-in on the client; discard the
      // temporary tokens and never persist, log or return the submitted password.
      return response({email});
    }
    const token=request.headers.get('Authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if(!token||token.length>10000)return response({error:'Entre com sua conta verificada.'},401);
    let account;
    try{account=await authorize(fetcher,apiKey,token,verify);}catch{return response({error:'Entre com sua conta verificada.'},401);}
    phase='authorized';
    if(action==='openRegistration'||action==='closeRegistration'){
      const uid=encodeURIComponent(account.uid);
      const [verified,original]=await Promise.all([
        getOwnDoc(fetcher,token,'securityVerifiedMembers/'+uid),getOwnDoc(fetcher,token,'weeklyReportMembers/'+uid)
      ]);
      let coach;try{coach=resolveSecuritySession(account,verified,original);}catch{}
      if(coach?.role!=='admin')return response({error:'Somente o técnico pode abrir o cadastro.'},403);
      if(action==='openRegistration'){
        const settings=await getOwnDoc(fetcher,token,'settings/workspace_season');
        if(settings?.studentProjectionVersion!==1||!settings.activeSeasonId||settings.transitionLock)return response({error:'Habilite primeiro as solicitações após a seleção.'},403);
      }
      // A closed window is the default; the teacher may explicitly close it
      // earlier. Enrollment grants always remain subject to live Firestore rules.
      const until=action==='openRegistration'?now()+30*86400000:0;
      await db.prepare('INSERT INTO registration_window(id,open_until) VALUES (1,?1) ON CONFLICT(id) DO UPDATE SET open_until=excluded.open_until').bind(until).run();
      return response({signupOpen:until>now()});
    }
    const current=await db.prepare('SELECT username,email_cipher FROM login_aliases WHERE uid=?1').bind(account.uid).first();
    if(action==='my'){
      // A verified email/password or Google login confirms the same Firebase UID.
      // Repair a stale/corrupted alias envelope only for its authorized owner.
      // Never change the username, UID, password or the account's permissions.
      if(current){
        let storedEmail=null;try{storedEmail=await unseal(envelope,current.email_cipher,account.uid);}catch{}
        if(storedEmail!==account.email){
          if(!await canClaim(fetcher,token,account))return response({error:'O cadastro precisa estar autorizado ou aguardando aprovação após a seleção.'},403);
          const sealed=await seal(envelope,account.email,account.uid);
          await db.prepare('UPDATE login_aliases SET email_cipher=?1 WHERE uid=?2 AND username=?3 AND email_cipher=?4').bind(sealed,account.uid,current.username,current.email_cipher).run();
        }
      }
      return response({username:current?.username||null});
    }
    const alias=normalize(data.username);
    if(!username(alias))return response({error:'Escolha um usuário de 3 a 24 caracteres: letras, números, ponto, traço ou sublinhado.'},400);
    if(!await canClaim(fetcher,token,account))return response({error:'O cadastro precisa estar autorizado ou aguardando aprovação após a seleção.'},403);
    if(current)return current.username===alias?response({username:alias}):response({error:'Esta conta já tem um usuário definido. Entre com ele.'},409);
    const sealed=await seal(envelope,account.email,account.uid);
    const added=await db.prepare('INSERT INTO login_aliases (username,uid,email_cipher,created_at) VALUES (?1,?2,?3,?4) ON CONFLICT DO NOTHING RETURNING username').bind(alias,account.uid,sealed,now()).first();
    if(!added)return response({error:'Este usuário está indisponível. Escolha outro.'},409);
    return response({username:added.username});
  }catch(error){
    // Safe failure category only; never log request bodies, password, address or token.
    console.warn('New Gears username access unavailable',phase,error?.name==='TimeoutError'?'timeout':error?.name==='TypeError'?'transport':'other');
    return response({error:'O acesso por usuário está temporariamente indisponível. Tente novamente.',code:phase==='firebase'?'NG_AUTH_CONNECTION':phase==='rate'?'NG_AUTH_LIMIT':'NG_AUTH_UNAVAILABLE'},503);
  }
}
