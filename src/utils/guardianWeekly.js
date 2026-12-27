import {validDate,sessionEntries} from './teamProcesses.js';
import {addCalendarDays} from './seasonManagement.js';
import {mondayOf} from './trainingAssessment.js';

export const MAX_GUARDIAN_WEEKS=52;
export const FAMILY_WEEK_DAYS={
 '-':'Sem chamada registrada', 'a':'Falta registrada','j':'Falta justificada',
 'p':'Presente · entrega não conferida','m':'Presente · resumo não entregue',
 's':'Resumo entregue · aguardando técnico','r':'Entregue · precisa refazer','v':'Entregue e validado'
};
export const FAMILY_CONDUCT={u:'Não informado',n:'Nenhuma ocorrência confirmada',y:'Acompanhamento necessário'};
const PACKED=/^(\d{4}-\d{2}-\d{2})\|(-|\d{1,3}|1000)\|(-|\d{1,3}|1000)\|([-ajpmsrv]{7})\|([uny])$/;
export const isCompletedWeek=(week,today)=>validDate(week)&&mondayOf(week)===week&&addCalendarDays(week,6)<today;
export const isPublishableWeek=(week,today,startDate)=>validDate(week)&&validDate(today)&&mondayOf(week)===week&&week<=today&&(!startDate||addCalendarDays(week,6)>=startDate);
export function blankGuardianWeek(week){return {week,tasksDone:null,tasksTotal:null,days:'-------',conduct:'u'};}
export function encodeGuardianWeek(value){
 if(!validDate(value?.week)||mondayOf(value.week)!==value.week||typeof value.days!=='string'||!/^[-ajpmsrv]{7}$/.test(value.days)||!Object.hasOwn(FAMILY_CONDUCT,value.conduct))throw Error('Confira a semana e os registros de acompanhamento.');
 const {tasksDone:d,tasksTotal:t}=value;
 if(!(d===null&&t===null)&&(!Number.isInteger(d)||!Number.isInteger(t)||d<0||t<d||t>1000))throw Error('Confira as tarefas da semana: concluídas não podem exceder as acompanhadas.');
 return [value.week,d??'-',t??'-',value.days,value.conduct].join('|');
}
export function decodeGuardianWeek(value){
 const match=typeof value==='string'&&PACKED.exec(value);
 if(!match)throw Error('Semana de acompanhamento inválida.');
 const [,week,done,total,days,conduct]=match;
 const out={week,tasksDone:done==='-'?null:Number(done),tasksTotal:total==='-'?null:Number(total),days,conduct};
 if(encodeGuardianWeek(out)!==value)throw Error('Semana de acompanhamento inválida.');
 return out;
}
export function guardianWeekList(weeks){
 if(weeks===undefined||weeks==='')return [];
 if(typeof weeks==='string'){
  if(!weeks.endsWith(';'))throw Error('Histórico semanal inválido.');
  return weeks.slice(0,-1).split(';');
 }
 return weeks;
}
export function validateGuardianWeeks(weeks){
 weeks=guardianWeekList(weeks);
 if(!Array.isArray(weeks)||weeks.length>MAX_GUARDIAN_WEEKS)throw Error('O histórico comporta até 52 semanas publicadas da temporada.');
 const decoded=weeks.map(decodeGuardianWeek);
 if(new Set(decoded.map(row=>row.week)).size!==decoded.length)throw Error('Cada semana deve ter um único resumo.');
 return decoded.sort((a,b)=>b.week.localeCompare(a.week)).map(encodeGuardianWeek);
}
export function serializeGuardianWeeks(weeks){
 return validateGuardianWeeks(weeks).map(item=>item+';').join('');
}
export function replaceGuardianWeek(weeks,record){
 const value=encodeGuardianWeek(record);
 return serializeGuardianWeeks([value,...guardianWeekList(weeks).filter(item=>decodeGuardianWeek(item).week!==record.week)]);
}
export function weekMetrics(record){
 const codes=record.days.split('');
 const count=values=>codes.filter(c=>values.includes(c)).length;
 const attended=count('pmsrv'),absent=count('a'),excused=count('j'),unknown=count('p'),submitted=count('srv'),reviewed=count('rv'),validated=count('v'),missing=count('m'),retry=count('r'),awaiting=count('s');
 const percent=(part,total)=>total>0?Math.round(100*part/total):null;
 return {attended,absent,excused,unknown,submitted,reviewed,validated,missing,retry,awaiting,
  taskRate:record.tasksTotal===null?null:percent(record.tasksDone,record.tasksTotal),
  attendanceRate:percent(attended,attended+absent),submissionRate:percent(submitted,attended-unknown),
  validationRate:percent(validated,reviewed),pendingTasks:record.tasksTotal===null?null:record.tasksTotal-record.tasksDone};
}
// Derived strictly from the chosen student's confirmed attendance and selected
// week's assessments, limited to dates already reached. Missing source data never becomes a failed delivery.
export function suggestGuardianWeek({week,studentId,seasonId,sessions,attendanceReady,records,assessmentsReady,occurrences,conductReady,today,todaySubmissionClosed=true}){
 const out=blankGuardianWeek(week);
 const end=addCalendarDays(week,6),through=validDate(today)&&today<end?today:end;
 if(attendanceReady&&Array.isArray(sessions)){
  const ownRecords=new Map((Array.isArray(records)?records:[]).filter(r=>r.studentId===studentId&&r.date>=week&&r.date<=through).map(r=>[r.date,r]));
  out.days=Array.from({length:7},(_,i)=>{
   const date=addCalendarDays(week,i);
   if(date>through)return '-';
   const matching=sessions.filter(s=>s.seasonId===seasonId&&s.date===date).map(s=>sessionEntries(s)[studentId]?.status).filter(Boolean);
   // Many registrations on a date are counted once; confirmed presence wins.
   if(matching.some(status=>['present','late'].includes(status))){
    if(!assessmentsReady)return 'p';
    const record=ownRecords.get(date);
    if(!record?.presentation)return date===today&&!todaySubmissionClosed?'p':'m';
    return record.review?.decision==='validated'?'v':record.review?.decision==='retry'?'r':'s';
   }
   return matching.includes('absent')?'a':matching.includes('excused')?'j':'-';
  }).join('');
 }
 if(conductReady&&Array.isArray(occurrences)){
  out.conduct=occurrences.some(r=>r.status==='confirmed'&&r.date>=week&&r.date<=through)?'y':'n';
 }
 return out;
}
