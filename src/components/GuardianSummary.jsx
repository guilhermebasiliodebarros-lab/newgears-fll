import {useState} from 'react';
import {BookOpen,ClipboardCheck,CalendarDays,Lightbulb,Target,CheckCircle2,AlertCircle,ShieldCheck,ChartNoAxesCombined,Clock3} from 'lucide-react';
import {addCalendarDays,showDay,teamDay} from '../utils/seasonManagement';
import {decodeGuardianWeek,FAMILY_WEEK_DAYS,FAMILY_CONDUCT,weekMetrics,guardianWeekList} from '../utils/guardianWeekly';
import './GuardianPortal.css';
export function portalTime(value){
 try{const date=typeof value?.toDate==='function'?value.toDate():value?new Date(value):null;return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(date):'Data ainda não confirmada';}catch{return 'Data ainda não confirmada';}
}
const percentage=value=>value===null?'—':value+'%';
const periodLabel=week=>showDay(week)+' a '+showDay(addCalendarDays(week,6));
const pair=(part,total)=>part==null||total==null?'Não informado':part+' / '+total;
const weekdays=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const statusTone={v:'good',a:'warn',m:'warn',r:'warn',j:'neutral',s:'neutral',p:'neutral','-':'neutral'};
function Metric({title,value,detail,rate,icon:Icon}){
 return <article className="guardian-metric"><span className="guardian-metric__icon"><Icon size={20}/></span><h3>{title}</h3><strong>{value}</strong>
 {rate!==undefined&&rate!==null&&<div className="guardian-meter" role="progressbar" aria-label={title} aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100}><span style={{width:rate+'%'}}/></div>}<p>{detail}</p></article>;
}
function WeeklyDashboard({summary,rows,selected,setSelected}){
 const current=rows.find(row=>row.week===selected)||rows[0];
 const m=weekMetrics(current),recorded=m.attended+m.absent+m.excused;
 let publishedDay=summary.periodEnd;
 try{const timestamp=typeof summary.updatedAt?.toDate==='function'?summary.updatedAt.toDate():new Date(summary.updatedAt||Date.now());if(Number.isFinite(timestamp.getTime()))publishedDay=teamDay(timestamp);}catch{}
 const unfinished=addCalendarDays(current.week,6)>=publishedDay;
 const isCurrent=summary.periodStart===current.week&&summary.periodEnd===addCalendarDays(current.week,6);
 return <div className="guardian-week-dashboard">
  <aside className="guardian-week-list" aria-label="Semanas publicadas">
   <div><p className="guardian-kicker">TEMPORADA</p><h3>Histórico por semana</h3><p>{rows.length} {rows.length===1?'semana publicada':'semanas publicadas'} pelo técnico.</p></div>
   <div className="guardian-week-list__items">{rows.map(row=>{const stats=weekMetrics(row);return <button type="button" key={row.week} aria-pressed={current.week===row.week} onClick={()=>setSelected(row.week)}>
    <span>{periodLabel(row.week)}</span><small>{stats.pendingTasks===null?'Tarefas não informadas':stats.pendingTasks===0?'Tarefas acompanhadas em dia':stats.pendingTasks+' tarefa(s) pendente(s)'}</small><span className="guardian-week-list__tag">{percentage(stats.submissionRate)} entregas</span>
   </button>;})}</div>
   <div className="guardian-trend"><h3>Entregas ao longo das semanas</h3><p>Percentual dos treinos com registro de entrega confirmado.</p>{rows.slice(0,6).reverse().map(row=>{let rate=weekMetrics(row).submissionRate;return <div className="guardian-trend__row" key={row.week}><span>{showDay(row.week).slice(0,5)}</span><div className="guardian-meter" aria-hidden="true"><span style={{width:(rate??0)+'%'}}/></div><strong>{percentage(rate)}</strong></div>;})}</div>
  </aside>
  <div className="guardian-week-detail">
   <div className="guardian-week-detail__header"><div><p className="guardian-kicker">SEMANA SELECIONADA</p><h3>{periodLabel(current.week)}</h3><p>Indicadores dos registros revisados pelo técnico.</p></div><span className="guardian-tag">{unfinished?"Semana em andamento na publicação":"Semana encerrada"}</span></div>
   <div className="guardian-week-metrics">
    <Metric title="Tarefas concluídas" value={pair(current.tasksDone,current.tasksTotal)} rate={m.taskRate} detail={m.pendingTasks===null?'Sem contagem publicada':m.pendingTasks===0?'Nenhuma tarefa pendente':m.pendingTasks+' ainda não concluída(s)'} icon={ClipboardCheck}/>
    <Metric title="Frequência" value={percentage(m.attendanceRate)} rate={m.attendanceRate} detail={recorded?m.attended+' presença(s) · '+m.absent+' falta(s) · '+m.excused+' justificada(s)':'Sem chamadas confirmadas'} icon={CalendarDays}/>
    <Metric title="Resumos entregues" value={percentage(m.submissionRate)} rate={m.submissionRate} detail={m.attended-m.unknown>0?m.submitted+' de '+(m.attended-m.unknown)+' treinos com entrega conferida':'Sem entregas conferidas'} icon={CheckCircle2}/>
    <Metric title="Média das avaliações" value={percentage(m.validationRate)} rate={m.validationRate} detail={m.reviewed?m.validated+' de '+m.reviewed+' apresentações revisadas e validadas':'Nenhuma avaliação revisada'} icon={ChartNoAxesCombined}/>
   </div>
   <div className="guardian-followup">
    <article className="guardian-followup__attention"><div><AlertCircle size={20}/><h3>O que precisa de atenção</h3></div><ul>
      <li><span>Tarefas pendentes</span><strong>{m.pendingTasks??'Não informado'}</strong></li>
      <li><span>Treinos sem resumo entregue</span><strong>{m.attended-m.unknown?m.missing:'Não informado'}</strong></li>
      <li><span>Apresentações para refazer</span><strong>{m.reviewed?m.retry:'Não informado'}</strong></li>
      <li><span>Aguardando avaliação do técnico</span><strong>{m.attended-m.unknown?m.awaiting:"Não informado"}</strong></li>
     </ul>{m.unknown>0&&<p>{m.unknown} treino(s) ainda sem conferência da entrega.</p>}<p>Uma revisão pendente não é uma falha do aluno.</p></article>
    <article className="guardian-followup__conduct"><div><ShieldCheck size={20}/><h3>Convivência e compromisso</h3></div><strong className={'guardian-status '+(current.conduct==='y'?'guardian-status--warn':'guardian-status--neutral')}>{FAMILY_CONDUCT[current.conduct]}</strong><p>{current.conduct==='y'?'Houve ocorrência confirmada pelo técnico nesta semana. Converse com o aluno e com a equipe sobre o combinado de recuperação.':current.conduct==='n'?'Nenhuma ocorrência confirmada até a atualização publicada desta semana.':'O técnico ainda não publicou uma sinalização desta semana.'}</p><p>Os motivos e detalhes das ocorrências não ficam disponíveis neste link.</p></article>
   </div>
   <section className="guardian-day-section"><header><h3><Clock3 size={18}/> Dia a dia dos treinos</h3><p>Confira a entrega e o retorno de cada dia registrado. Dias ainda não realizados ficam sem chamada.</p></header><div className="guardian-day-grid">{[...current.days].map((code,i)=><article key={i} className={'guardian-day guardian-day--'+statusTone[code]}><small>{weekdays[i]}</small><strong>{showDay(addCalendarDays(current.week,i)).slice(0,5)}</strong><p>{FAMILY_WEEK_DAYS[code]}</p></article>)}</div></section>
   {isCurrent?<Notes summary={summary}/>:<section><p className="guardian-summary__muted">Feedback da última publicação ({showDay(summary.periodStart)} a {showDay(summary.periodEnd)}), não da semana selecionada:</p><Notes summary={summary}/></section>}
  </div>
 </div>;
}
function Notes({summary}){
 return <section className="guardian-summary__notes" aria-label="Aprendizagem e orientação do técnico">{[
  [BookOpen,'Aprendizagens',summary.learning],[Lightbulb,'Desenvolvimento pessoal',summary.development],
  [ClipboardCheck,'Avaliações e feedback',summary.assessment],[Target,'Próximos passos',summary.nextStep],
 ].map(([Icon,title,value])=><article key={title}><h3><Icon size={18}/>{title}</h3><p>{value||'Ainda não informado neste resumo.'}</p></article>)}</section>;
}
export default function GuardianSummary({summary,demo=false,selectedWeek,onSelectWeek}){
 const [localWeek,setLocalWeek]=useState('');
 if(!summary)return null;
 const rows=guardianWeekList(summary.weeks).map(decodeGuardianWeek).sort((a,b)=>b.week.localeCompare(a.week));
 return <section className="ng-panel guardian-summary" aria-label="Resumo de acompanhamento">
  <div className="guardian-summary__hero"><div><p className="guardian-kicker">{demo?'Demonstração fictícia':'Acompanhamento individual reservado'}</p><h2>{summary.displayName} · Minha jornada na New Gears</h2><p>Última publicação: {showDay(summary.periodStart)} a {showDay(summary.periodEnd)} · {portalTime(summary.updatedAt)}.</p></div><span className="guardian-hero-mark" aria-hidden="true"><ShieldCheck size={36}/></span></div>
  <p className="ng-status-note">Resumo individual revisado pelo técnico. A avaliação é de acompanhamento, não um boletim ou ranking. Novos registros aparecem após publicação.</p>
  {rows.length?<WeeklyDashboard summary={summary} rows={rows} selected={selectedWeek??localWeek} setSelected={onSelectWeek??setLocalWeek}/>:<><div className="guardian-summary__metrics"><Metric title="Tarefas no período" value={pair(summary.tasksDone,summary.tasksTotal)} icon={ClipboardCheck} detail="Concluídas / acompanhadas."/><Metric title="Constância de presença" value={pair(summary.attendancePresent,summary.attendanceTotal)} icon={CalendarDays} detail="Presenças / registros não dispensados. Faltas justificadas não reduzem este indicador."/></div><p className="ng-status-note">O histórico semanal aparecerá depois que o técnico publicar as primeiras semanas.</p><Notes summary={summary}/></>}
 </section>;
}
