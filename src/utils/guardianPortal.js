import {validDate,sessionEntries} from './teamProcesses.js';
import {localDateOf} from './evolution.js';
import {serializeGuardianWeeks} from './guardianWeekly.js';
export const validPortalId=value=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
export const normalizedEmail=value=>typeof value==='string'?value.trim().toLowerCase():'';
export const validGuardianEmail=value=>/^[^@/\s]{1,80}@[^@/\s.]+(?:\.[^@/\s.]+)+$/.test(value)&&value.length<=254;
export function emptyGuardianSummary(student,today){
 return {displayName:String(student?.name||'Integrante').trim().split(/\s+/)[0],periodStart:today,periodEnd:today,tasksDone:null,tasksTotal:null,attendancePresent:null,attendanceTotal:null,learning:'',development:'',assessment:'',nextStep:''};
}
export function validateGuardianSummary(value){
 const out={};
 for(const [field,max] of [['displayName',80],['learning',500],['development',500],['assessment',500],['nextStep',500]]){
  if(typeof value?.[field]!=='string'||value[field].length>max)throw Error('Confira os campos do resumo.');
  out[field]=value[field].trim();
 }
 if(!out.displayName)throw Error('Informe o nome de referência do aluno.');
 if(!validDate(value.periodStart)||!validDate(value.periodEnd)||value.periodStart>value.periodEnd)throw Error('Confira o período do resumo.');
 out.periodStart=value.periodStart;out.periodEnd=value.periodEnd;
 for(const [part,total] of [['tasksDone','tasksTotal'],['attendancePresent','attendanceTotal']]){
  if(value[part]===null&&value[total]===null){out[part]=null;out[total]=null;continue;}
  if(!Number.isInteger(value[part])||!Number.isInteger(value[total])||value[part]<0||value[total]<value[part]||value[total]>1000)throw Error('Confira os totais; preencha os dois números ou deixe ambos vazios.');
  out[part]=value[part];out[total]=value[total];
 }
 if(value.weeks!==undefined)out.weeks=serializeGuardianWeeks(value.weeks);
 return out;
}
export function minimalGuardianSummary(value){
 const record=validateGuardianSummary(value);
 if(!/^[^\s@/]{1,40}$/.test(record.displayName))throw Error('Use apenas o primeiro nome ou apelido, sem espaços.');
 return record;
}
export function guardianSourceCounts({student,seasonId,periodStart,periodEnd,tasks,tasksReady,sessions,attendanceReady}){
 const ownDate=value=>{const date=localDateOf(value);return !!date&&date>=periodStart&&date<=periodEnd;};
 const scoped=item=>item?.seasonId===seasonId;
 const result={};
 if(tasksReady&&Array.isArray(tasks)){
  const rows=tasks.filter(task=>scoped(task)&&(task.assigneeId===student.id||Array.isArray(task.participants)&&task.participants.some(person=>person?.id===student.id))&&(ownDate(task.createdAt)||ownDate(task.dueDate)||ownDate(task.completedAt)));
  result.tasksTotal=rows.length;result.tasksDone=rows.filter(task=>task.status==='done'&&ownDate(task.completedAt)).length;
 }
 if(attendanceReady&&Array.isArray(sessions)){
  const entries=sessions.filter(session=>scoped(session)&&ownDate(session.date)).map(session=>sessionEntries(session)[student.id]).filter(entry=>entry && entry.status!=='excused');
  result.attendanceTotal=entries.length;result.attendancePresent=entries.filter(entry=>['present','late'].includes(entry.status)).length;
 }
 return result;
}
export function guardianPortalLink(id,base){
 if(!validPortalId(id))throw Error('Link inválido.');
 const url=new URL('/',base);url.searchParams.set('portal',id);return url.href;
}
