import { useState } from 'react';
import { AlertTriangle, ArrowUpRight, ClipboardCheck, LifeBuoy, Users } from 'lucide-react';
import { taskDeadlineLabel } from '../../utils/taskDeadlines';
import { isActiveStudent, taskParticipants } from '../../utils/teamProcesses';
import { belongsToStudent } from '../../utils/workflowImprovements';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';

export default function CoachWorkQueue({ pending, students, records, api, date, daily, onNewTask, onOpenTask }) {
  const [filter, setFilter] = useState('');
  const review = pending.filter((task) => task.status === 'review');
  const blocked = pending.filter((task) => task.block && !task.block.resolvedAt);
  const requests = records.filter((record) => record.help && !record.help.answeredAt);
  const working = pending.filter((task) => task.status === 'todo' || task.status === 'doing');
  const available = students.filter((person) => isActiveStudent(person) && !working.some((task) => belongsToStudent(task, person, students)));
  const groups = [
    { id: 'review', label: 'Entregas para revisar', icon: ClipboardCheck, total: review.length },
    { id: 'available', label: 'Alunos sem tarefa', icon: Users, total: available.length },
    { id: 'help', label: 'Ajuda e impedimentos', icon: LifeBuoy, total: requests.length + blocked.length },
  ];
  const selected = filter || groups.find(({ total }) => total > 0)?.id || 'review';

  return <section className="smg-panel smg-coach-queue" aria-label="Fila de trabalho">
    <h3><ClipboardCheck size={19} /> Fila de trabalho</h3>
    <div className="smg-queue-filters" role="group" aria-label="Filtrar pendências">
      {groups.map(({ id, label, icon: Icon, total }) => <button type="button" key={id} onClick={() => setFilter(id)} aria-pressed={selected === id}>
        <Icon size={17} aria-hidden="true" /><strong>{id === 'help' && !daily.data && !total ? '—' : total}</strong><span>{label}</span>
      </button>)}
    </div>
    {selected === 'review' && (review.length ? <ul className="smg-stack">
      {review.map((task) => <li className="smg-queue-row" key={task.id}>
        <div><strong>{task.text}</strong><p>{taskParticipants(task, students).map((person) => person.name).join(', ') || 'Sem responsável'}{task.dueDate ? ' · ' + taskDeadlineLabel(task) : ''}</p></div>
        <ActionButton aria-label={'Revisar: ' + task.text} onClick={() => onOpenTask(task.id)}>Revisar <ArrowUpRight size={15} aria-hidden="true" /></ActionButton>
      </li>)}
    </ul> : <p className="smg-queue-empty">Nenhuma entrega aguardando revisão.</p>)}
    {selected === 'available' && (available.length ? <>
      <ul className="smg-stack">{available.map((person) => <li className="smg-queue-row" key={person.id}>
        <div><strong>{person.name}</strong><p>{person.station || 'Sem estação'}</p></div>
      </li>)}</ul>
      <ActionButton onClick={onNewTask}>Criar tarefa <ArrowUpRight size={15} aria-hidden="true" /></ActionButton>
    </> : <p className="smg-queue-empty">Cada integrante ativo tem uma tarefa aberta para executar.</p>)}
    {selected === 'help' && <>
      <ResourceState resource={daily} />
      {!api && <p className="smg-muted">Entre com a conta do técnico para consultar os pedidos privados de ajuda.</p>}
      {daily.data && !requests.length && !blocked.length && <p className="smg-queue-empty">Nenhum pedido de ajuda ou impedimento aberto.</p>}
      {requests.length > 0 && <ul className="smg-stack">{requests.map((record) => <li key={record.studentId} className="smg-notebox">
        <strong>{record.studentName}</strong><p>{record.help.message}</p>
        <ActionForm onAction={(form) => api.write({ action: 'answer-help', studentId: record.studentId, date, response: form.get('response') })} onSuccess={daily.refresh}>
          <label>Orientação ao aluno<textarea name="response" rows={2} minLength={3} maxLength={300} required /></label>
          <ActionButton type="submit">Responder</ActionButton>
        </ActionForm>
      </li>)}</ul>}
      {blocked.length > 0 && <ul className="smg-stack">{blocked.map((task) => <li key={task.id} className="smg-queue-row">
        <div><strong>{task.text}</strong><p className="smg-queue-block"><AlertTriangle size={15} aria-hidden="true" /> {task.block.reason}</p></div>
        <ActionButton aria-label={'Abrir impedimento: ' + task.text} onClick={() => onOpenTask(task.id)}>Abrir tarefa <ArrowUpRight size={15} aria-hidden="true" /></ActionButton>
      </li>)}</ul>}
    </>}
  </section>;
}
