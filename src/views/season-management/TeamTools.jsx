import { ArrowUpRight, BookOpen, CalendarDays, Columns3, MessageSquare, Users, Trophy, Wrench, Compass } from 'lucide-react';
import { belongsToStudent } from '../../utils/workflowImprovements';
import { isActiveStudent } from '../../utils/teamProcesses';
import { compareEventsByDate } from '../../utils/agenda';
import { showDay } from '../../utils/seasonManagement';
import { ActionButton } from './ManagementControls';
import './management.css';

export function TeamTools({ technical, student, students, tasks, events, date, onNavigate }) {
  const open = tasks.filter((task) => task.status !== 'done' && (technical || belongsToStudent(task, student, students)));
  const next = events.filter((event) => event.date >= date && event.status !== 'concluido').sort(compareEventsByDate)[0];
  const tools = [
    ['kanban', 'Kanban', Columns3, open.length + (open.length === 1 ? ' tarefa aberta' : ' tarefas abertas')],
    ['logbook', 'Diário', BookOpen, technical ? 'Consultar registros por aluno' : 'Registrar testes e descobertas'],
    ['competition', 'Ritmo da temporada', Trophy, 'Acompanhar entregas e preparação'],
    ['engineering', 'Oficina de engenharia', Wrench, 'Guardar nomes, versões e evidências'],
    ['skills', technical ? 'Desenvolvimento individual' : 'Minha trilha', Compass, 'Próximos passos de aprendizado'],
    ['agenda', 'Agenda', CalendarDays, next ? next.title + ' · ' + showDay(next.date).slice(0, 5) : 'Consultar compromissos e prazos'],
    ...(technical ? [['students', 'Alunos', Users, students.filter(isActiveStudent).length + ' integrantes ativos']] : []),
  ];
  return <nav aria-label="Ferramentas da equipe" className="smg-tools">{tools.map(([id, label, Icon, detail]) =>
    <button type="button" key={id} data-tool={id} onClick={() => onNavigate(id)}>
      <span className="smg-tool-icon"><Icon size={21} /></span><span><strong>{label}</strong><small>{detail}</small></span><ArrowUpRight size={15} aria-hidden="true" />
    </button>)}</nav>;
}

export function TaskFeedback({ tasks, student, students, onOpenTask }) {
  const entries = tasks.filter((task) => belongsToStudent(task, student, students) && task.feedback?.trim())
    .sort((a, b) => String(b.reviewedAt || '').localeCompare(String(a.reviewedAt || '')));
  return <section className="smg"><div className="smg-panel"><h2><MessageSquare size={21} /> Meu feedback</h2>
    <p className="smg-muted">Orientações do técnico nas revisões das suas tarefas.</p>
    {entries.length ? <ul className="smg-stack">{entries.map((task) => <li key={task.id} className="smg-notebox">
      <strong>{task.text}</strong><p>{task.feedback}</p><ActionButton onClick={() => onOpenTask(task.id)}>Abrir tarefa</ActionButton>
    </li>)}</ul> : <p className="smg-notebox">Você ainda não recebeu uma devolutiva no Kanban.</p>}
  </div></section>;
}

export function SeasonAgendaHeader({ tasks, technical, student, students, date, onOpenTask, onNewEvent }) {
  const work = tasks.filter((task) => task.status !== 'done' && task.dueDate && (technical || belongsToStudent(task, student, students)))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.text.localeCompare(b.text));
  return <header className="smg"><section className="smg-panel">
    <div className="smg-split"><div><h2>Agenda da equipe</h2><p className="smg-muted">Compromissos do treino e prazos de entrega do Kanban.</p></div>
      <ActionButton primary onClick={onNewEvent}><CalendarDays size={16} /> Novo evento</ActionButton></div>
    <details className="smg-detail" open><summary>{technical ? 'Entregas da equipe' : 'Minhas entregas'} ({work.length})</summary>
      {work.length ? <ul className="smg-stack smg-deadlines">{work.map((task) => <li key={task.id}><span className={task.dueDate < date ? 'smg-text-warn' : ''}>{showDay(task.dueDate)}{task.dueDate < date ? ' · Em atraso' : task.dueDate === date ? ' · Hoje' : ''}</span><button type="button" className="smg-link" onClick={() => onOpenTask(task.id)}>{task.text}</button></li>)}</ul>
        : <p>Nenhuma tarefa aberta com prazo definido.</p>}
    </details>
  </section></header>;
}
