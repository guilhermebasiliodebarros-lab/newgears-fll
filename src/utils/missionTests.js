import { validDate } from './teamProcesses.js';
import { teamDay } from './seasonManagement.js';

export const MISSION_TEST_KIND='mission-test-track';
export const MAX_MISSION_TRACKS=80;
export const MAX_MISSION_ATTEMPTS=180;
export const MAX_ATTEMPT_CORRECTIONS=3;
export const TEST_FAILURE_CAUSES={alignment:'Alinhamento / posição inicial',mechanical:'Garra / mecânica',code:'Programação',sensor:'Sensor / leitura',field:'Condição do campo',timeout:'Tempo excedido',other:'Outro motivo'};
export const safeMissionId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const txt=(value,max,label,min=0)=>{
 if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw Error('Confira '+label+'.');
 return value.trim();
};
const date=value=>{if(!validDate(value))throw Error('Informe a data real do teste.');return value;};
const time=(value,max=3600)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<0.1||value>max)throw Error('Informe o tempo medido entre 0 e '+max+' segundos.');return Math.round(value*10)/10;};
const iso=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw Error('Registro sem data válida.');return new Date(value).toISOString();};

export function validateMissionGoal(goal){
 if(!goal)throw Error('Missão inválida.');
 return {code:txt(goal.code,36,'o código/número'),name:txt(goal.name,100,'o nome da missão',3),configuration:txt(goal.configuration,140,'a configuração ou versão',2),
 criterion:txt(goal.criterion,300,'o critério de sucesso observado',5),targetSeconds:goal.targetSeconds===null?null:time(goal.targetSeconds)};
}

export function validateAttemptData(data){
 if(!data||!['success','failure','void'].includes(data.outcome))throw Error('Escolha o resultado observado.');
 const outcome=data.outcome;
 const cause=outcome==='failure'?data.cause:'';
 if(outcome==='failure'&&!Object.hasOwn(TEST_FAILURE_CAUSES,cause))throw Error('Escolha a causa provável da falha.');
 const details=txt(data.details,200,'a observação',outcome==='failure'?5:0);
 return {date:date(data.date),outcome,seconds:time(data.seconds),cause,details};
}
function validateAttempt(attempt){
 if(!attempt||!safeMissionId(attempt.id)||!Array.isArray(attempt.corrections)||attempt.corrections.length>MAX_ATTEMPT_CORRECTIONS)throw Error('Tentativa inválida.');
 const data=validateAttemptData(attempt.data);
 const corrections=attempt.corrections.map(row=>({at:iso(row.at),reason:txt(row.reason,180,'o motivo da correção',5),previous:validateAttemptData(row.previous)}));
 if(corrections[0]?.previous.outcome==='void'||data.outcome==='void'&&!corrections.length)throw Error('Anulação sem histórico.');
 return {id:attempt.id,data,recordedAt:iso(attempt.recordedAt),corrections};
}
export function validateMissionTrack(record,{seasonId,trackId}={}){
 if(!record||record.kind!==MISSION_TEST_KIND||!safeMissionId(record.seasonId)||seasonId&&record.seasonId!==seasonId||!safeMissionId(record.id)||trackId&&trackId!==record.id||!Number.isSafeInteger(record.revision)||record.revision<1||!Array.isArray(record.attempts)||record.attempts.length>MAX_MISSION_ATTEMPTS)throw Error('Série de testes inválida ou de outra temporada.');
 const goal=validateMissionGoal(record.goal),attempts=record.attempts.map(validateAttempt);
 if(new Set(attempts.map(row=>row.id)).size!==attempts.length)throw Error('Há tentativas duplicadas.');
 return {kind:MISSION_TEST_KIND,id:record.id,seasonId:record.seasonId,title:'Testes do robô · '+goal.name,goal,attempts,revision:record.revision,updatedAt:iso(record.updatedAt)};
}

/** Append-only originals/corrections; objective & configuration cannot change after testing. */
export function updateMissionTrack(previous,input,{seasonId,trackId,expectedRevision,now=new Date().toISOString()}={}){
 if(!safeMissionId(seasonId)||!safeMissionId(trackId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Identificação da temporada ou missão inválida.');
 const prior=previous?validateMissionTrack(previous,{seasonId,trackId}):null;
 if((prior?.revision||0)!==expectedRevision)throw Error('A missão mudou em outro acesso. Confira o histórico antes de tentar novamente.');
 if(!input||!['create','edit-goal','append','correct'].includes(input.action))throw Error('Alteração inválida.');
 let goal=prior?.goal,attempts=[...(prior?.attempts||[])];
 if(input.action==='create'){
  if(prior)throw Error('A missão já existe.');
  goal=validateMissionGoal(input.goal);
 }else if(!prior)throw Error('Missão não localizada.');
 else if(input.action==='edit-goal'){
  if(attempts.length)throw Error('Crie outra série para mudar o objetivo, a configuração ou a meta após testes.');
  goal=validateMissionGoal(input.goal);
 }else if(input.action==='append'){
  if(attempts.length>=MAX_MISSION_ATTEMPTS)throw Error('Limite desta série atingido. Crie uma nova série para continuar preservando este histórico.');
  if(!safeMissionId(input.attemptId)||attempts.some(row=>row.id===input.attemptId))throw Error('Tentativa repetida. Atualize o histórico.');
  const data=validateAttemptData(input.data);
  if(data.date>teamDay(new Date(now)))throw Error('Não é possível registrar um teste futuro.');
  if(data.outcome==='void')throw Error('Registre um resultado real; uma anulação só pode corrigir uma tentativa existente.');
  attempts.push({id:input.attemptId,data,recordedAt:iso(now),corrections:[]});
 }else{
  const index=attempts.findIndex(row=>row.id===input.attemptId);
  if(index<0)throw Error('Tentativa não localizada.');
  const old=attempts[index];
  if(old.corrections.length>=MAX_ATTEMPT_CORRECTIONS)throw Error('Limite de correções atingido; o histórico foi preservado.');
  const reason=txt(input.reason,180,'o motivo da correção',5);
  const data=validateAttemptData(input.data);
  if(data.date>teamDay(new Date(now)))throw Error('Não é possível registrar um teste futuro.');
  if(JSON.stringify(data)===JSON.stringify(old.data))throw Error('Nenhuma alteração nos dados da tentativa.');
  attempts[index]={...old,data,corrections:[...old.corrections,{at:iso(now),reason,previous:old.data}]};
 }
 return validateMissionTrack({kind:MISSION_TEST_KIND,id:trackId,seasonId,goal,attempts,revision:(prior?.revision||0)+1,updatedAt:iso(now)},{seasonId,trackId});
}

export function missionTestMetrics(track){
 const rows=[...track.attempts].reverse().filter(row=>row.data.outcome!=='void').sort((a,b)=>b.data.date.localeCompare(a.data.date)||b.recordedAt.localeCompare(a.recordedAt));
 const successful=rows.filter(row=>row.data.outcome==='success');
 const times=rows.map(row=>row.data.seconds);
 const successTimes=successful.map(row=>row.data.seconds);
 const average=values=>values.length?Math.round(values.reduce((s,v)=>s+v,0)/values.length*10)/10:null;
 const recent=rows.slice(0,5);
 const meets=row=>row.data.outcome==='success'&&(track.goal.targetSeconds===null||row.data.seconds<=track.goal.targetSeconds);
 const recentWithin=recent.filter(meets).length;
 const readiness=recent.length<5?'insufficient':recentWithin>=4&&meets(recent[0])?'consistent':'review';
 const causes=Object.entries(TEST_FAILURE_CAUSES).map(([id,label])=>({id,label,count:rows.filter(row=>row.data.outcome==='failure'&&row.data.cause===id).length})).filter(row=>row.count).sort((a,b)=>b.count-a.count);
 return {rows,count:rows.length,successes:successful.length,failures:rows.length-successful.length,rate:rows.length?Math.round(successful.length/rows.length*100):null,
  averageTime:average(times),averageSuccessTime:average(successTimes),bestSuccessTime:successTimes.length?Math.min(...successTimes):null,
  recent,recentWithin,readiness,causes,voided:track.attempts.length-rows.length};
}
