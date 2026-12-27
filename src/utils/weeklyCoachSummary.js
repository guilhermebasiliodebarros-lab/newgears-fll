import { validDate } from './teamProcesses.js';
import { teamDay, addCalendarDays, showDay } from './seasonManagement.js';
import { localDateOf } from './evolution.js';
import { RHYTHM_FRONTS, taskHasRhythmEvidence } from './seasonRhythm.js';

export function coachWeek(today, previous=false){
  if(!validDate(today))throw Error('Data inválida para o resumo semanal.');
  const offset=(new Date(today+'T12:00:00Z').getUTCDay()+6)%7;
  const start=addCalendarDays(today,-offset-(previous?7:0));
  const end=addCalendarDays(start,6);
  return {start,end,through:end>today?today:end,nextStart:addCalendarDays(today,-offset+7),nextEnd:addCalendarDays(today,-offset+13)};
}
const dateOf=value=>{try{return localDateOf(value);}catch{return '';}};
const source=(list,ready,seasonId,identity=row=>row.id)=>{
  if(ready!==true||!Array.isArray(list))return null;
  const seen=new Set();
  return list.filter(row=>{
    if(!row||row.seasonId!==seasonId && !(seasonId==='legacy'&&!row.seasonId))return false;
    const id=identity(row);
    if(typeof id!=='string'||!id||seen.has(id))return false;
    seen.add(id);return true;
  });
};

export function buildWeeklyCoachSummary({seasonId,today=teamDay(),previous=false,tasks,tasksReady=false,diary,diaryReady=false,reports,reportsReady=false}){
  const period=coachWeek(today,previous);
  const inWeek=value=>{const day=dateOf(value);return Boolean(day&&day>=period.start&&day<=period.through);};
  // Unknown or unconfirmed sources are null, not zero. Only authoritative scoped records count.
  const taskRows=source(tasks,tasksReady,seasonId);
  const diaryRows=source(diary,diaryReady,seasonId,row=>row.refPath||(row.studentId&&row.id?row.studentId+'/'+row.id:row.id));
  const reportRows=source(reports,reportsReady,seasonId)?.filter(row=>row.status!=='withdrawn')??null;
  let advances=null,planning=null;
  if(taskRows){
    const completed=taskRows.filter(row=>row.status==='done'&&inWeek(row.completedAt));
    const evidence=completed.filter(taskHasRhythmEvidence);
    const submitted=taskRows.filter(row=>inWeek(row.submittedAt)).length;
    const open=taskRows.filter(row=>['todo','doing','review'].includes(row.status));
    const categories=RHYTHM_FRONTS.map(front=>({title:front.title,count:completed.filter(row=>(RHYTHM_FRONTS.some(item=>item.id===row.tag)?row.tag:'geral')===front.id).length})).filter(row=>row.count>0);
    advances={completed:completed.length,evidence:evidence.length,submitted,categories,
      missingDate:taskRows.filter(row=>row.status==='done'&&!dateOf(row.completedAt)).length};
    planning={open:open.length,blocked:open.filter(row=>row.block&&!row.block.resolvedAt).length,
      review:open.filter(row=>row.status==='review').length,
      overdue:open.filter(row=>validDate(row.dueDate)&&row.dueDate<today).length,
      upcoming:open.filter(row=>validDate(row.dueDate)&&row.dueDate>=period.nextStart&&row.dueDate<=period.nextEnd).length,
      undated:open.filter(row=>!validDate(row.dueDate)).length};
  }
  const diaries=diaryRows?{count:diaryRows.filter(row=>inWeek(row.date)).length,missingDate:diaryRows.filter(row=>!dateOf(row.date)).length}:null;
  const publications=reportRows?{count:reportRows.filter(row=>inWeek(row.createdAt)).length,missingDate:reportRows.filter(row=>!dateOf(row.createdAt)).length}:null;
  return {period,today,advances,diaries,publications,planning};
}

export function weeklyCoachText(summary){
  const {period,today,advances,diaries,publications,planning}=summary;
  const dateRange=showDay(period.start)+' a '+showDay(period.through);
  const missing='Dados não confirmados.';
  const lines=['NEW GEARS — Resumo interno semanal',dateRange+(period.through<period.end?' (semana em andamento)':''),'','AVANÇOS REGISTRADOS'];
  if(advances){
    lines.push('Tarefas concluídas: '+advances.completed+'. Com evidência registrada: '+advances.evidence+'. Submissões registradas: '+advances.submitted+'.');
    if(advances.categories.length) lines.push('Entregas por frente: '+advances.categories.map(row=>row.title+' ('+row.count+')').join('; ')+'.');
    if(advances.missingDate)lines.push('Tarefas concluídas sem data válida não incluídas: '+advances.missingDate+'.');
  }else lines.push('Tarefas: '+missing);
  lines.push(diaries?'Diários datados: '+diaries.count+'.'+(diaries.missingDate?' Sem data válida: '+diaries.missingDate+'.':''):'Diários: '+missing);
  lines.push(publications?'Relatórios publicados: '+publications.count+'.'+(publications.missingDate?' Sem data válida: '+publications.missingDate+'.':''):'Relatórios: '+missing);
  lines.push('','PENDÊNCIAS ATUAIS (consulta em '+showDay(today)+')');
  if(planning)lines.push('Ativas: '+planning.open+'; bloqueadas: '+planning.blocked+'; aguardando revisão: '+planning.review+'; vencidas: '+planning.overdue+'.','Próxima semana ('+showDay(period.nextStart)+' a '+showDay(period.nextEnd)+'): '+planning.upcoming+' com prazo previsto; '+planning.undated+' sem prazo definido.');
  else lines.push(missing);
  lines.push('','PRÓXIMOS PASSOS SUGERIDOS','Revisar as evidências e retornos, resolver impedimentos e combinar responsabilidades e prazos no Kanban.','Resumo agregado de registros disponíveis: não comprova qualidade das evidências, não avalia alunos e não inclui nomes ou dados pessoais.');
  return lines.join('\n');
}
