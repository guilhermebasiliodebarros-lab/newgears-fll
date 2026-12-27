import { useMemo, useState } from 'react';
import { CalendarDays, ClipboardCheck, Copy, FileText, ListTodo, ShieldCheck, Target, ArrowRight } from 'lucide-react';
import { buildWeeklyCoachSummary, weeklyCoachText } from '../utils/weeklyCoachSummary';
import { teamDay, showDay } from '../utils/seasonManagement';
import { InterfaceButton } from './InterfacePrimitives';
import './WeeklyCoachSummary.css';

const shown=value=>value===null?'—':value;
export default function WeeklyCoachSummary({user,seasonId,today=teamDay(),tasks,tasksReady=false,diary,diaryReady=false,reports,reportsReady=false,onNavigate,showReportsNavigation=true}){
  const [previous,setPrevious]=useState(false);
  const [showText,setShowText]=useState(false);
  const [message,setMessage]=useState('');
  // Caller only supplies the authenticated coach; no student version or direct data access.
  const summary=useMemo(()=>user?.type==='admin'&&seasonId?buildWeeklyCoachSummary({seasonId,today,previous,tasks,tasksReady,diary,diaryReady,reports,reportsReady}):null,[user?.type,seasonId,today,previous,tasks,tasksReady,diary,diaryReady,reports,reportsReady]);
  if(!summary)return null;
  const {period,advances,diaries,publications,planning}=summary;
  const text=weeklyCoachText(summary);
  async function copy(){
    try{await navigator.clipboard.writeText(text);setMessage('Resumo copiado. Confira antes de compartilhar.');}
    catch{setShowText(true);setMessage('Não foi possível usar a área de transferência. Selecione o texto abaixo e copie manualmente.');}
  }
  return <section className="ng-panel weekly-coach-summary" aria-label="Resumo semanal do técnico">
    <header className="ng-section-header"><div><p className="ng-eyebrow"><CalendarDays size={16}/> Acompanhamento interno</p><h2>Resumo semanal do técnico</h2><p>Um retrato das entregas, evidências e próximos passos, com os registros disponíveis da temporada.</p></div><span className="ng-badge"><ShieldCheck size={15}/>Somente técnico</span></header>
    <div className="weekly-coach-summary__period"><div role="group" aria-label="Período do resumo"><InterfaceButton aria-pressed={!previous} onClick={()=>{setPrevious(false);setMessage('');}}>Semana atual</InterfaceButton><InterfaceButton aria-pressed={previous} onClick={()=>{setPrevious(true);setMessage('');}}>Semana anterior</InterfaceButton></div><strong>{showDay(period.start)} a {showDay(period.through)} {period.through<period.end&&<small>· em andamento</small>}</strong></div>
    <h3><Target size={18}/>Avanços registrados no período</h3>
    <div className="weekly-coach-summary__grid">{[
      ['Tarefas concluídas',advances?.completed??null,'Conclusões com data no período.'],
      ['Com evidências',advances?.evidence??null,'Das tarefas concluídas; conteúdo não validado automaticamente.'],
      ['Diários datados',diaries?.count??null,'Registros pela data da atividade.'],
      ['Relatórios publicados',publications?.count??null,'Novas publicações, sem contar retiradas.'],
    ].map(([label,value,detail])=><article key={label}><span>{label}</span><strong>{shown(value)}</strong><p>{value===null?'Dados não confirmados nesta consulta.':value===0?'Nenhum registro encontrado na fonte consultada.':detail}</p></article>)}</div>
    {advances&&<p className="weekly-coach-summary__hint"><ClipboardCheck size={16}/>{advances.submitted} tarefa(s) com envio registrado neste período. {advances.missingDate>0&&`${advances.missingDate} tarefa(s) concluída(s) sem data válida foram excluídas.`}</p>}
    {advances?.categories.length>0&&<div className="weekly-coach-summary__fronts" aria-label="Entregas por frente">{advances.categories.map(item=><span className="ng-badge" key={item.title}>{item.title} · {item.count}</span>)}</div>}
    {(diaries?.missingDate>0||publications?.missingDate>0)&&<p className="ng-status-note">Registros sem data válida foram excluídos: {diaries?.missingDate||0} diário(s), {publications?.missingDate||0} relatório(s).</p>}
    <h3><ListTodo size={18}/>O que precisa de atenção agora</h3><p>Posição atual em {showDay(today)}, inclusive ao consultar a semana anterior; não é uma reconstrução histórica.</p>
    {planning?<div className="weekly-coach-summary__grid">{[['Impedimentos ativos',planning.blocked,'Converse sobre o que falta para avançar.'],['Em revisão',planning.review,'Confira as evidências e dê retorno.'],['Tarefas vencidas',planning.overdue,'Reorganize os prazos em conjunto.'],['Próxima semana',planning.upcoming,`Prazos de ${showDay(period.nextStart)} a ${showDay(period.nextEnd)}.`]].map(([title,count,hint])=><article key={title}><span>{title}</span><strong>{count}</strong><p>{hint}</p></article>)}</div>:<p className="ng-status-note">Dados de tarefas não confirmados nesta consulta.</p>}
    <aside className="weekly-coach-summary__next"><FileText size={20}/><div><strong>Para alinhar na próxima reunião</strong><p>Revisar evidências, combinar apoio aos impedimentos e confirmar responsáveis e prazos.{planning?' Há '+planning.undated+' tarefa(s) ativa(s) sem prazo definido.':''}</p></div></aside>
    <div className="weekly-coach-summary__actions">{onNavigate&&<><InterfaceButton onClick={()=>onNavigate('kanban')}>Abrir Kanban<ArrowRight size={15}/></InterfaceButton><InterfaceButton onClick={()=>onNavigate('logbook')}>Diários<ArrowRight size={15}/></InterfaceButton>{showReportsNavigation&&<InterfaceButton onClick={()=>onNavigate('weekly_reports')}>Relatórios<ArrowRight size={15}/></InterfaceButton>}</>}<InterfaceButton variant="primary" onClick={copy}><Copy size={15}/>Copiar resumo agregado</InterfaceButton><InterfaceButton aria-expanded={showText} onClick={()=>setShowText(value=>!value)}>{showText?'Ocultar texto':'Ver texto'}</InterfaceButton></div>
    <p className="weekly-coach-summary__hint"><ShieldCheck size={15}/>Este resumo não inclui nomes, conteúdo de registros, notas ou situações disciplinares. Não envia mensagens automaticamente.</p>
    {showText&&<label className="weekly-coach-summary__text">Texto para revisar antes de copiar<textarea readOnly rows={10} value={text}/></label>}
    {message&&<p className="ng-status-note" role="status">{message}</p>}
  </section>;
}
