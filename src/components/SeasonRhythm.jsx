import { ArrowRight, Camera, CheckCircle2, CircleHelp, Flag, CalendarDays, ClipboardCheck, Gauge } from 'lucide-react';
import { seasonRhythm } from '../utils/seasonRhythm';
import { competitionUrl } from '../utils/competition';
import { recordDay } from '../utils/workspaceRecords';
import { InterfaceButton } from './InterfacePrimitives';
import './SeasonRhythm.css';

const labels = { neutral:'Sem tarefas', danger:'Precisa de apoio', warning:'Em preparação', success:'Entregas prontas' };
export default function SeasonRhythm({ tasks = [], plan, students = [], today, canManage, onNavigate, onOpenTask, onSection }) {
  const rhythm = seasonRhythm(tasks, { today, students });
  const criteria = (plan?.criteria || []);
  const evidencePending = criteria.filter(item => item.status !== 'done' || (String(item.evidence || '').trim().length < 8 && !competitionUrl(item.evidenceUrl))).length;
  const rehearsal = (plan?.schedule || []).filter(item => /\b(simula|ensaio|treino)/i.test(item.title) && recordDay(item.at) >= today).sort((a,b) => a.at.localeCompare(b.at))[0];
  return <section className="ng-panel ng-season-rhythm" aria-label="Painel de ritmo da temporada">
    <header className="ng-section-header"><div><p className="ng-eyebrow"><Gauge size={16}/> Ritmo da temporada</p><h3>{canManage ? 'Avançar juntos, sem correr no final.' : 'Pequenos passos, grandes descobertas.'}</h3><p>{canManage ? 'Veja o que está de pé, onde apoiar e o que ainda precisa de registro.' : 'Veja o andamento das suas tarefas disponíveis; não é uma comparação com os colegas.'}</p></div><span className="ng-rhythm-kicker">2027 · Planejamento interno</span></header>
    <div className="ng-rhythm-metrics">
      <div><CheckCircle2 size={18}/><strong>{rhythm.complete}/{rhythm.count}</strong><small>Entregas aprovadas com registro</small></div>
      <div><CircleHelp size={18}/><strong>{rhythm.blocked}</strong><small>Impedimentos para resolver</small></div>
      <div><CalendarDays size={18}/><strong>{rhythm.overdue}</strong><small>Prazo a recombinar</small></div>
      <div><Camera size={18}/><strong>{rhythm.missing}</strong><small>Concluídas sem evidência registrada</small></div>
    </div>
    <div className="ng-rhythm-fronts">{rhythm.fronts.map(front => <article key={front.id} data-tone={front.tone}>
      <div className="ng-rhythm-front-head"><h4>{front.title}</h4><span className="ng-rhythm-status"><i aria-hidden="true"/>{labels[front.tone]}</span></div><p>{front.note}</p>
      {front.percentage !== null ? <><progress aria-label={front.title + ' · entregas com registro'} value={front.percentage} max="100"/><small>{front.complete.length} de {front.items.length} com registro · {front.review.length} aguardam revisão</small>
        {front.priority.slice(0,2).map(task=><button className="ng-rhythm-task" key={task.id} type="button" onClick={()=>onOpenTask ? onOpenTask(task.id) : onNavigate('kanban')}><span>{task.text || 'Tarefa'}<small>{front.blocked.includes(task)?'Precisa de ajuda':front.overdue.includes(task)?'Prazo passou':front.missing.includes(task)?'Registro pendente':front.unassigned.includes(task)?'Combinar responsável':front.review.includes(task)?'Revisão':recordDay(task.dueDate)?'Prazo '+recordDay(task.dueDate).split('-').reverse().join('/'):'Combinar prazo'}</small></span><ArrowRight size={15}/></button>)}
      </> : <small>Sem dados: planeje uma missão quando fizer sentido.</small>}
    </article>)}</div>
    <div className="ng-rhythm-quick">
      <div><Camera size={21}/><div><h4>Registrar enquanto acontece</h4><p>{evidencePending} critério(s) da preparação sem conclusão documentada. Fotografe montagem e teste no momento em que acontecerem; não recrie evidências depois.</p></div><InterfaceButton onClick={()=>onSection('criteria')}>Ver evidências <ArrowRight size={14}/></InterfaceButton></div>
      <div><Flag size={21}/><div><h4>Simular antes da competição</h4><p>{rehearsal ? rehearsal.title + ' · ' + recordDay(rehearsal.at).split('-').reverse().join('/') : 'Combine um simulado periódico: teste, apresente, receba feedback e registre o próximo ajuste.'}</p></div><InterfaceButton onClick={()=>onSection('schedule')}>Ver programação <ArrowRight size={14}/></InterfaceButton></div>
    </div>
    <div className="ng-rhythm-footer"><p><ClipboardCheck size={16}/> Os sinais mostram tarefas registradas, não nota oficial, nem qualidade ou esforço individual. Reveja os prazos com a equipe.</p><InterfaceButton variant="primary" onClick={()=>onNavigate('kanban')}>Abrir Kanban <ArrowRight size={16}/></InterfaceButton><InterfaceButton onClick={()=>onNavigate('overview')}>Treino de hoje <ArrowRight size={16}/></InterfaceButton></div>
  </section>;
}
