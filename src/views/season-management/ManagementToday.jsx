import { BookOpen, CalendarDays, CirclePause, ClipboardCheck, Clock3, Flag, LifeBuoy, Users, Wrench } from 'lucide-react';
import { TRAINING_BLOCKS, showDay } from '../../utils/seasonManagement';
import { isActiveStudent } from '../../utils/teamProcesses';
import { belongsToStudent } from '../../utils/workflowImprovements';
import { briefingTasks } from '../../utils/workspaceBriefing';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';
import { TeamTools } from './TeamTools';

const statusLabels = { todo: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluída' };
const noSession = { records: [] };

export function ManagementToday({ api, season, date, technical, student, students = [], tasks = [], events = [], attendance, isTrainingDay = true, onOpenTask, onNavigate, onNewTask }) {
  const pending = briefingTasks(tasks, { student, technical, students, today: date });
  const activeStudents = students.filter(isActiveStudent);
  const withoutTask = activeStudents.filter((person) => !tasks.some((task) => ['todo', 'doing'].includes(task.status) && belongsToStudent(task, person, students)));
  const reviewCount = tasks.filter((task) => task.status === 'review').length;
  const blockedCount = pending.filter((task) => task.block && !task.block.resolvedAt).length;
  const canRecordToday = date >= season.startDate;
  const daily = useManagementResource(api, { section: 'daily', date }, Boolean(api && canRecordToday));
  const records = (daily.data || noSession).records;

  return <section className="smg smg-today" aria-label="Painel de hoje">
    <header className="smg-hero">
      <div><p className="smg-kicker"><CalendarDays size={16} /> {showDay(date)} · {season.name}</p>
        <h2>{technical ? 'Manhã da equipe' : 'Seu treino de hoje'}</h2>
        <p>{technical ? 'Acompanhe a chamada, as entregas e quem precisa de apoio.' : 'Confira sua responsabilidade e registre o resultado antes do fechamento.'}</p>
        <div className="smg-actions">
          {technical && <ActionButton primary onClick={onNewTask}><Flag size={17} /> Nova tarefa</ActionButton>}
          <ActionButton primary={!technical} onClick={() => onNavigate(technical ? 'attendance' : 'kanban')}><ClipboardCheck size={17} /> {technical ? 'Abrir chamada' : 'Minhas tarefas'}</ActionButton>
          {technical ? <ActionButton onClick={() => onNavigate('discipline')}><Users size={17} /> Convivência</ActionButton> : <ActionButton onClick={() => onNavigate('feedback')}><BookOpen size={17} /> Meu feedback</ActionButton>}
        </div>
      </div>
      <div className="smg-hours" aria-label="Horários da manhã">
        <Clock3 size={23} /><span>Treino</span><strong>07h às 11h</strong>
        <span>Depois das 11h, tempo livre até as aulas às 12h40.</span>
      </div>
    </header>

    <TeamTools {...{ technical, student, students, tasks, events, date, onNavigate }} />

    {!canRecordToday && <p className="smg-callout">Primeiro dia do ciclo em {showDay(season.startDate)}.</p>}
    {canRecordToday && !isTrainingDay && <p className="smg-callout">Hoje não há treino previsto na escala. Abaixo estão os horários dos dias de treino.</p>}

    {technical && <div className="smg-metrics" aria-label="Acompanhamento do dia">
      <Metric icon={<Users size={18} />} value={attendance ? attendance.presentIds?.length ?? 0 : '—'} label={attendance ? 'Presenças na chamada' : 'Chamada pendente'} />
      <Metric icon={<Flag size={18} />} value={withoutTask.length} label="Sem tarefa para executar" />
      <Metric icon={<ClipboardCheck size={18} />} value={reviewCount} label="Entregas para revisar" />
      <Metric icon={<LifeBuoy size={18} />} value={daily.data ? records.filter((record) => record.help && !record.help.answeredAt).length + blockedCount : blockedCount} label={daily.data ? 'Pedidos e impedimentos' : 'Tarefas com impedimento'} />
    </div>}

    <div className="smg-grid">
      <section className="smg-panel" aria-label="Programação do treino">
        <h3><Clock3 size={19} /> Programação da manhã</h3>
        <ol className="smg-schedule">
          {TRAINING_BLOCKS.map((block) => <li key={block.start} className={block.pause ? 'smg-break' : ''}>
            <div className="smg-time">{block.pause && <CirclePause size={15} />}{block.start}–{block.end}</div>
            <div><strong>{block.title}</strong><p>{block.detail}</p></div>
          </li>)}
        </ol>
        <p className="smg-notebox">Água, banheiro e outras necessidades são permitidos durante o treino. Peça ao técnico antes de sair.</p>
      </section>

      <section className="smg-panel" aria-label={technical ? 'Prioridades da equipe' : 'Suas prioridades'}>
        <h3><Wrench size={19} /> {technical ? 'Trabalho da equipe' : 'Minhas prioridades'}</h3>
        {pending.length > 0 ? <ul className="smg-stack">
          {pending.slice(0, 5).map((task) => <li className="smg-task" key={task.id}>
            <div><strong>{task.text}</strong><p>{statusLabels[task.status] || 'A fazer'}{task.dueDate ? ' · ' + showDay(task.dueDate) : ''}</p>
              {task.completionCriteria && <p>{task.completionCriteria}</p>}
              {task.block && !task.block.resolvedAt && <span className="smg-text-warn">Impedimento: {task.block.reason}</span>}
            </div>
            <ActionButton onClick={() => onOpenTask(task.id)}>Abrir</ActionButton>
          </li>)}
        </ul> : <p className="smg-muted">{technical ? 'As tarefas abertas aparecem aqui.' : 'Você está sem tarefa aberta. Combine a próxima atividade com o técnico.'}</p>}
        {technical && withoutTask.length > 0 && <p className="smg-notebox"><strong>Sem tarefa: </strong>{withoutTask.map((person) => person.name).join(', ')}</p>}
        {!technical && <details className="smg-detail"><summary>Terminei minha tarefa</summary><p>Combine com o técnico uma atividade de apoio: repetir um teste, documentar uma descoberta ou ajudar outra frente.</p></details>}
      </section>
    </div>

    {canRecordToday && (api ? <><ResourceState resource={daily} />
      {daily.data && (technical
        ? <CoachDaily records={records} api={api} date={date} onRefresh={daily.refresh} />
        : <StudentDaily key={date} record={records[0]} api={api} onRefresh={daily.refresh} />)}
    </> : <div className="smg-callout"><LifeBuoy size={20} /> Pedidos privados de ajuda e fechamento individual ficam disponíveis no acesso autenticado. Você também pode usar o Diário.</div>)}
  </section>;
}

function Metric({ icon, value, label }) {
  return <div className="smg-metric"><span>{icon}{label}</span><strong>{value}</strong></div>;
}

function StudentDaily({ record, api, onRefresh }) {
  return <div className="smg-grid">
    <section className="smg-panel">
      <h3><LifeBuoy size={19} /> Pedir ajuda</h3>
      {record?.help && <div className="smg-notebox"><strong>{record.help.answeredAt ? 'Orientação do técnico' : 'Aguardando retorno'}</strong><p>{record.help.response || record.help.message}</p></div>}
      {(!record?.help || record.help.answeredAt) && <ActionForm onAction={(form) => api.write({ action: 'help', message: form.get('message') })} onSuccess={(_, form) => { form.reset(); onRefresh(); }}>
        <label>O que está impedindo seu avanço?<textarea name="message" rows={2} required minLength={3} maxLength={300} /></label>
        <ActionButton type="submit" primary>Enviar pedido</ActionButton>
      </ActionForm>}
    </section>
    <section className="smg-panel">
      <h3><BookOpen size={19} /> Fechamento do dia</h3>
      {record?.closing && <p className="smg-text-good">Fechamento registrado.</p>}
      <ActionForm onAction={(form) => api.write({ action: 'closing', ...Object.fromEntries(form) })} onSuccess={onRefresh}>
        <label>O que fiz?<textarea name="delivered" rows={2} minLength={3} maxLength={300} required defaultValue={record?.closing?.delivered} /></label>
        <label>O que descobri?<textarea name="learned" rows={2} minLength={3} maxLength={300} required defaultValue={record?.closing?.learned} /></label>
        <label>Qual é o próximo passo?<textarea name="next" rows={2} minLength={3} maxLength={300} required defaultValue={record?.closing?.next} /></label>
        <ActionButton type="submit" primary>{record?.closing ? 'Atualizar fechamento' : 'Salvar fechamento'}</ActionButton>
      </ActionForm>
    </section>
  </div>;
}

function CoachDaily({ records, api, date, onRefresh }) {
  return <section className="smg-panel">
    <h3><LifeBuoy size={19} /> Pedidos de ajuda e fechamentos</h3>
    {records.length ? <ul className="smg-stack">{records.map((record) => <li key={record.studentId} className="smg-notebox">
      <strong>{record.studentName}</strong>
      {record.help && <><p>{record.help.message}</p>{record.help.answeredAt ? <p className="smg-text-good">{record.help.response}</p> : <ActionForm onAction={(form) => api.write({ action: 'answer-help', studentId: record.studentId, date, response: form.get('response') })} onSuccess={onRefresh}>
        <label>Orientação ao aluno<textarea name="response" rows={2} minLength={3} maxLength={300} required /></label><ActionButton type="submit">Responder</ActionButton>
      </ActionForm>}</>}
      {record.closing && <details className="smg-detail"><summary>Fechamento registrado</summary><dl><dt>Resultado</dt><dd>{record.closing.delivered}</dd><dt>Aprendizado</dt><dd>{record.closing.learned}</dd><dt>Próximo passo</dt><dd>{record.closing.next}</dd></dl></details>}
    </li>)}</ul> : <p className="smg-muted">Nenhum pedido ou fechamento registrado hoje.</p>}
  </section>;
}
