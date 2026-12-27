// Runs as the Gmail account owner. No service-account key or SMTP credential.
// Deploy as web app; all actions require a verified Firebase coach session.
const PROJECT = 'gestao-new-gears';
const WEB_KEY = 'AIzaSyAeHmw9cMxzhu-nbXDIU21DxkcwZU0kKtM'; // Firebase public web API key
const APP_URL = 'https://codex-firebase-auth-preview.newgears-fll.pages.dev/';
const MAX_DAILY_RECIPIENTS = 50;
const STORE = () => PropertiesService.getScriptProperties();

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function fail(status, message) { const e = new Error(message); e.safeStatus=status; throw e; }
function id(value) {
  if(typeof value!=='string'||! /^[\w-]{1,128}$/.test(value)||['__proto__','constructor','prototype'].includes(value)) fail(400,'Identificador inválido.');
  return value;
}
function email(value) {
  const s=typeof value==='string'?value.trim().toLowerCase():'';
  return s.length<=254&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(s)?s:'';
}
function decode(v) {
  if(!v||'nullValue' in v)return null;
  if('stringValue' in v)return v.stringValue;
  if('booleanValue' in v)return v.booleanValue;
  if('integerValue' in v)return Number(v.integerValue);
  if('doubleValue' in v)return v.doubleValue;
  if('timestampValue' in v)return v.timestampValue;
  if('arrayValue' in v)return (v.arrayValue.values||[]).map(decode);
  if('mapValue' in v)return fields(v.mapValue.fields);
  return null;
}
function fields(values) {
  const result=Object.create(null);
  Object.keys(values||{}).forEach(k=>{result[k]=decode(values[k]);});
  return result;
}
function getDoc(token,path) {
  const url='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/(default)/documents/'+path.split('/').map(encodeURIComponent).join('/');
  const response=UrlFetchApp.fetch(url,{headers:{Authorization:'Bearer '+token},muteHttpExceptions:true,followRedirects:false});
  const code=response.getResponseCode();
  if(code===404)return null;
  if(code!==200)fail(code===401||code===403?403:503,'A consulta privada não foi autorizada.');
  return fields(JSON.parse(response.getContentText()).fields);
}
function authorize(token) {
  if(typeof token!=='string'||token.length>10000||! /^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))fail(401,'Entre no painel com sua conta do técnico.');
  const response=UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+WEB_KEY,{method:'post',contentType:'application/json',payload:JSON.stringify({idToken:token}),muteHttpExceptions:true,followRedirects:false});
  if(response.getResponseCode()!==200)fail(401,'Sessão Firebase inválida.');
  const account=(JSON.parse(response.getContentText()).users||[])[0];
  const address=email(account&&account.email);
  if(!account||account.disabled||account.emailVerified!==true||!address||!account.localId)fail(403,'Conta não autorizada.');
  // Only the account that owns this script may use its Gmail send permission.
  if(address!==email(Session.getEffectiveUser().getEmail()))fail(403,'Use a conta do técnico que autorizou o Gmail.');
  const uid=id(account.localId);
  const original=getDoc(token,'weeklyReportMembers/'+uid);
  const verified=getDoc(token,'securityVerifiedMembers/'+uid);
  if(!original||!verified||original.active!==true||verified.active!==true||original.role!=='admin'||verified.role!=='admin'||email(original.email)!==address||email(verified.email)!==address||(original.studentId||'')!==''||(verified.studentId||'')!=='')fail(403,'Perfil técnico não autorizado.');
  // The live Firestore rule also verifies the same signed identity on this private coach path.
  const workspace=getDoc(token,'settings/workspace_season');
  if(!workspace)fail(403,'Temporada indisponível.');
  return {uid,email:address,workspace};
}
function todayBr() { return Utilities.formatDate(new Date(),'America/Sao_Paulo','yyyy-MM-dd'); }
function changeDay(day,n) {
  const dt=new Date(day+'T12:00:00Z');dt.setUTCDate(dt.getUTCDate()+n);return dt.toISOString().slice(0,10);
}
function showDate(day) { if(!/^\d{4}-\d{2}-\d{2}$/.test(day))fail(409,'Data inválida.');return day.split('-').reverse().join('/'); }
function hash(value) { return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8).map(n=>((n+256)%256).toString(16).padStart(2,'0')).join(''); }
function receiptKey(season,student,occurrence) { return 'job_'+hash('confirm|'+season+'|'+student+'|'+occurrence); }
function getReceipt(key) {
  const raw=STORE().getProperty(key);
  if(!raw)return null;
  const saved=JSON.parse(raw);
  return {status:saved.status==='sending'?'uncertain':saved.status,sentCount:saved.sentCount||0,at:saved.at||''};
}
function sendOnce(key,recipients,subject,body) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(5000))return {status:'uncertain',sentCount:0};
  try {
    const previous=getReceipt(key);
    if(previous)return previous;
    const dailyKey='daily_'+todayBr();
    const daily=Number(STORE().getProperty(dailyKey)||0);
    if(!Number.isFinite(daily)||daily+recipients.length>MAX_DAILY_RECIPIENTS||MailApp.getRemainingDailyQuota()<recipients.length) return {status:'quota',sentCount:0};
    const testDailyKey='test_daily_'+todayBr();
    if(key.startsWith('test_')){
      const testDaily=Number(STORE().getProperty(testDailyKey)||0);
      if(!Number.isFinite(testDaily)||testDaily+recipients.length>6)return {status:'quota',sentCount:0};
      STORE().setProperty(testDailyKey,String(testDaily+recipients.length));
    }
    const at=new Date().toISOString();
    // Persist before attempting a send. Ambiguous failures are never retried automatically.
    STORE().setProperty(key,JSON.stringify({status:'sending',sentCount:0,at}));
    STORE().setProperty(dailyKey,String(daily+recipients.length));
    let sent=0;
    try{
      recipients.forEach(to=>{
        MailApp.sendEmail({to,subject,body,name:'New Gears'});
        sent++;
        STORE().setProperty(key,JSON.stringify({status:'sending',sentCount:sent,at}));
      });
      const result={status:'submitted',sentCount:sent,at};
      STORE().setProperty(key,JSON.stringify(result));return result;
    }catch(_error){
      const result={status:'uncertain',sentCount:sent,at};
      STORE().setProperty(key,JSON.stringify(result));return result;
    }
  } finally { lock.releaseLock(); }
}
function incidentContext(input,user) {
  const season=id(input.season),student=id(input.studentId),occurrence=id(input.occurrenceId);
  const key=receiptKey(season,student,occurrence);
  if(user.workspace.activeSeasonId!==season||user.workspace.transitionLock||user.workspace.managementProfile?.seasonId!==season)fail(409,'Abra a temporada ativa.');
  const path='seasonManagement/'+season;
  const settings=getDoc(input.token,path);
  const member=getDoc(input.token,path+'/members/'+student);
  const event=member&&Array.isArray(member.occurrences)&&member.occurrences.find(x=>x.id===occurrence&&x.status==='confirmed');
  if(!event)fail(409,'A ocorrência precisa estar confirmada.');
  const today=todayBr();
  if(event.date>today||!/^\d{4}-\d{2}-\d{2}$/.test(event.date))fail(409,'Data inválida.');
  const from=changeDay(today,-13);
  const count=member.occurrences.filter(x=>x.status==='confirmed'&&x.date>=from&&x.date<=today).length;
  const disabled=!settings||settings.emailEnabled!==true;
  if(disabled)return {key,status:'disabled'};
  const coachEmail=email(settings.coachEmail);
  const studentEmail=email(member.email);
  const management=Array.isArray(settings.managementEmails)?settings.managementEmails:[];
  if(management.length>5||management.some(v=>!email(v)))fail(409,'Confira os e-mails da gestão.');
  if(!coachEmail||!management.length||!studentEmail)return {key,status:'missing-student'};
  const recipients=[...new Set([coachEmail,...management.map(email),studentEmail])];
  const body=['Uma atualização de convivência da equipe New Gears foi confirmada.',
    'Data do registro: '+showDate(event.date)+'.',
    'Ocorrências confirmadas nos últimos 14 dias: '+count+'.',
    'Acesse o painel autenticado para acompanhar os detalhes conforme seu perfil:',
    APP_URL].join('\n\n');
  return {key,recipients,subject:'New Gears · Aviso privado',body};
}
function doPost(e) {
  try{
    const raw=e&&e.postData&&e.postData.contents;
    if(!raw||raw.length>16000)fail(400,'Pedido de aviso inválido.');
    const input=JSON.parse(raw);
    const actions={status:[],test:['requestId','testRecipient'],dispatch:['season','studentId','occurrenceId'],receipt:['season','studentId','occurrenceId']};
    if(!input||typeof input!=='object'||Array.isArray(input)||!Object.prototype.hasOwnProperty.call(actions,input.action))fail(400,'Ação inválida.');
    if(Object.keys(input).some(k=>!['action','token',...actions[input.action]].includes(k)))fail(400,'Pedido inválido.');
    const user=authorize(input.token);
    if(input.action==='status')return reply({ok:true,configured:true,provider:'gmail',recipient:user.email,quota:Math.min(MAX_DAILY_RECIPIENTS,MailApp.getRemainingDailyQuota())});
    if(input.action==='test'){
      const key='test_'+hash(user.uid+'|'+id(input.requestId));
      const extra=input.testRecipient===undefined?'':email(input.testRecipient);
      if(input.testRecipient!==undefined&&!extra)fail(400,'Endereço de teste inválido.');
      const recipients=[...new Set([user.email,extra].filter(Boolean))];
      return reply({ok:true,...sendOnce(key,recipients,'[TESTE] New Gears · Avisos 2027','Esta é uma mensagem fictícia de teste do envio de avisos da New Gears. Nenhum dado de aluno foi utilizado.')});
    }
    const context=incidentContext(input,user);
    const existing=getReceipt(context.key);
    if(existing)return reply({ok:true,...existing});
    if(context.status)return reply({ok:true,status:context.status});
    if(input.action==='receipt')return reply({ok:true,status:'not-sent'});
    return reply({ok:true,...sendOnce(context.key,context.recipients,context.subject,context.body)});
  }catch(error){
    return reply({ok:false,status:error.safeStatus||503,error:error.safeStatus?error.message:'Não foi possível concluir o aviso.'});
  }
}
// This function only requests the minimal send-mail permission, never sends a message.
function verificarPermissoes() { MailApp.getRemainingDailyQuota(); }
