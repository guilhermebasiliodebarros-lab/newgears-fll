import { useState } from 'react';
import { BookOpen, CalendarDays, CirclePause, ClipboardCheck, Clock3, Flag, LifeBuoy, Users, Wrench } from 'lucide-react';
import { PREVIOUS_TRAINING_REVIEW, TRAINING_BLOCKS, TRAINING_PRESENTATION, showDay, teamDay, teamTime } from '../../utils/seasonManagement';
import { dailyReviewPhase } from '../../utils/dailyTrainingReview';
import { taskDeadlineLabel } from '../../utils/taskDeadlines';
import { xpProgress } from '../../utils/seasonXp';
import { briefingTasks } from '../../utils/workspaceBriefing';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import CoachWorkQueue from './CoachWorkQueue';
import TrainingAssessment from './TrainingAssessment';
import { DailyReviewNotice } from './DailyTrainingReview';
import { demoTrainingTimes } from './demoStore';
import { useManagementResource } from './useManagementResource';
import { TeamTools } from './TeamTools';

const statusLabels = { todo: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluída' };
const noSession = { records: [] };

function focusReview(id) {
  const panel = document.getElementById(id);
  panel?.scrollIntoView({ block: 'start' });
  panel?.focus({ preventScroll: true });
}

export function ManagementToday({ api, season, date, now, preview = false, simulationNow, technical, student, students = [], tasks = [], events = [], attendance, isTrainingDay = true, onOpenTask, onNavigate, onNewTask }) {
  const [demoClock, setDemoClock] = useState(demoTrainingTimes[1][0]);
  const simulation = preview ? simulationNow || demoClock : undefined;
  const reviewDate = simulation ? teamDay(new Date(simulation)) : date;
  const reviewTime = simulation || now ? teamTime(simulation || now) : '';
  const queue = useManagementResource(api, { section: 'training-daily-queue', simulation, day: reviewDate }, Boolean(api && technical && season.startDate));
  const overdueReviews = (queue.data?.days || []).filter((day) => day.remaining > 0 && dailyReviewPhase(day.date, reviewDate, reviewTime) === 'pending');
  const progress = !technical && student ? xpProgress(student.xp) : null;
  const pending = briefingTasks(tasks, { student, technical, students, today: date });
  const prioritiesList = technical ? pending.filter((task) => task.status !== 'review' && (!task.block || task.block.resolvedAt)) : pending;
  const canRecordToday = Boolean(season.startDate && date >= season.startDate);
  const daily = useManagementResource(api, { section: 'daily', date }, Boolean(api && canRecordToday));
  const records = (daily.data || noSession).records;
  const time = technical && canRecordToday && isTrainingDay && Number.isFinite(now) && teamDay(now) === date ? teamTime(now) : '';
  const schedule = <TrainingSchedule {...{ time, preview }} />;
  const assessment = <TrainingAssessment {...{ api, technical, students, simulation, queue, overdueReviews }} date={reviewDate}
    time={reviewTime} startDate={season.startDate} setDemoClock={preview && !simulationNow ? setDemoClock : null} />;
  const tools = <TeamTools {...{ technical, student, students, tasks, events, date, onNavigate }} />;
  const priorities = <section className="smg-panel" aria-label={technical ? 'Prioridades da equipe' : 'Suas prioridades'}>
    <h3><Wrench size={19} /> {technical ? 'Trabalho da equipe' : 'Minhas prioridades'}</h3>
    {prioritiesList.length > 0 ? <ul className="smg-stack">
      {prioritiesList.slice(0, 5).map((task) => <li className="smg-task" key={task.id}>
        <div><strong>{task.text}</strong><p>{statusLabels[task.status] || 'A fazer'}{task.dueDate ? ' · ' + taskDeadlineLabel(task) : ''}</p>
          {!technical && task.completionCriteria && <p>{task.completionCriteria}</p>}
          {task.block && !task.block.resolvedAt && <span className="smg-text-warn">Impedimento: {task.block.reason}</span>}
        </div>
        <ActionButton onClick={() => onOpenTask(task.id)}>Abrir</ActionButton>
      </li>)}
    </ul> : <p className="smg-muted">{technical ? 'Nenhuma tarefa disponível para executar.' : 'Você está sem tarefa aberta. Combine a próxima atividade com o técnico.'}</p>}
    {!technical && <details className="smg-detail"><summary>Terminei minha tarefa</summary><p>Combine com o técnico uma atividade de apoio: repetir um teste, documentar uma descoberta ou ajudar outra frente.</p></details>}
  </section>;

  return <section className={'smg smg-today' + (technical ? ' smg-today--technical' : '')} aria-label="Painel de hoje">
    <header className="smg-hero">
      <div><p className="smg-kicker"><CalendarDays size={16} /> {showDay(date)} · {season.name}</p>
        <h2>{technical ? 'Manhã da equipe' : 'Seu treino de hoje'}</h2>
        {!technical && <p>Confira sua responsabilidade e registre o resultado antes do fechamento.</p>}
        <div className="smg-actions">
          {technical && <ActionButton primary onClick={onNewTask}><Flag size={17} /> Nova tarefa</ActionButton>}
          <ActionButton primary={!technical} disabled={technical && !canRecordToday} onClick={() => onNavigate(technical ? 'attendance' : 'kanban')}><ClipboardCheck size={17} /> {technical ? 'Abrir chamada' : 'Minhas tarefas'}</ActionButton>
          {technical ? <ActionButton onClick={() => onNavigate('discipline')}><Users size={17} /> Convivência</ActionButton> : <ActionButton onClick={() => onNavigate('feedback')}><BookOpen size={17} /> Meu feedback</ActionButton>}
          <ActionButton onClick={() => focusReview('avaliacao-do-treino')}>Avaliação do treino</ActionButton>
        </div>
      </div>
      {technical ? <p className="smg-coach-attendance"><Users size={16} aria-hidden="true" /> {attendance ? 'Presentes na chamada: ' + (attendance.presentIds?.length ?? 0) : 'Chamada pendente'}</p> : <div className="smg-hours" aria-label="Horários da manhã">
        <Clock3 size={23} /><span>Treino</span><strong>07h às 11h</strong>
        <span>Revisão de ontem das 09h30 às 09h50. Apresentação de hoje das 11h às 11h20.</span>
      </div>}
    </header>

    {technical && queue.data && <DailyReviewNotice pending={overdueReviews} onOpen={() => focusReview('avaliacao-diaria')} />}

    {progress && <button className="smg-xp-shortcut" type="button" onClick={() => onNavigate('xp')}>
      <span>Meu XP · {progress.level}</span>
      <progress max="100" value={progress.percent} aria-label="Progresso no nível" />
      <strong>{progress.xp.toLocaleString('pt-BR')} XP</strong><span>Ver extrato →</span>
    </button>}
    {!technical && tools}

    {!season.startDate && <div className="smg-callout smg-split"><p>O próximo ciclo está preparado. A data do primeiro treino está em aberto.</p>{technical && <ActionButton onClick={() => onNavigate('rotation')}>Definir data de início</ActionButton>}</div>}
    {season.startDate && !canRecordToday && <p className="smg-callout">Primeiro dia do ciclo em {showDay(season.startDate)}.</p>}
    {canRecordToday && !isTrainingDay && <p className="smg-callout">Hoje não há treino previsto na escala. Abaixo estão os horários dos dias de treino.</p>}

    {technical ? <>
      <div className="smg-coach-layout">
        <CoachWorkQueue {...{ pending, students, records, api, date, daily, onNewTask, onOpenTask }} />
        {schedule}
        <div className="smg-coach-support">{priorities}{tools}</div>
      </div>
      {records.some((record) => record.closing || record.help?.answeredAt) && <CoachHistory records={records} />}
    </> : <>{assessment}<div className="smg-grid">{schedule}{priorities}</div></>}

    {technical && assessment}

    {!technical && canRecordToday && (api ? <><ResourceState resource={daily} />
      {daily.data && <StudentDaily key={date} record={records[0]} api={api} onRefresh={daily.refresh} />}
    </> : <div className="smg-callout"><LifeBuoy size={20} /> Pedidos privados de ajuda e fechamento individual ficam disponíveis no acesso autenticado. Você também pode usar o Diário.</div>)}
  </section>;
}

function TrainingSchedule({ time, preview }) {
  return <section className="smg-panel smg-training-schedule" aria-label="Programação do treino">
    <h3><Clock3 size={19} /> Programação da manhã</h3>
    {time && <p className="smg-schedule-clock"><time dateTime={time}>{time}</time> · {preview ? 'Horário simulado' : 'Horário de Brasília'}</p>}
    <ol className="smg-schedule">
      {TRAINING_BLOCKS.map((block) => {
        const current = time >= block.start && time < block.end;
        const evaluation = block === PREVIOUS_TRAINING_REVIEW || block === TRAINING_PRESENTATION;
        return <li key={block.start} className={block.pause ? 'smg-break' : evaluation ? 'smg-assessment-slot' : undefined} aria-current={current ? 'time' : undefined}>
          <div className="smg-time">{block.pause && <CirclePause size={15} aria-hidden="true" />}{block.start}–{block.end}</div>
          <div><strong>{block.title}</strong>{current && <span className="smg-schedule-now">Agora</span>}<p>{block.detail}</p></div>
        </li>;
      })}
    </ol>
    <p className="smg-notebox">Água, banheiro e outras necessidades são permitidos durante o treino. Peça ao técnico antes de sair.</p>
  </section>;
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

function CoachHistory({ records }) {
  return <section className="smg-panel">
    <h3><BookOpen size={19} /> Respostas e fechamentos</h3>
    <ul className="smg-stack">{records.filter((record) => record.closing || record.help?.answeredAt).map((record) => <li key={record.studentId} className="smg-notebox">
      <strong>{record.studentName}</strong>
      {record.help?.answeredAt && <div><p>{record.help.message}</p><p className="smg-text-good">{record.help.response}</p></div>}
      {record.closing && <details className="smg-detail"><summary>Fechamento registrado</summary><dl><dt>Resultado</dt><dd>{record.closing.delivered}</dd><dt>Aprendizado</dt><dd>{record.closing.learned}</dd><dt>Próximo passo</dt><dd>{record.closing.next}</dd></dl></details>}
    </li>)}</ul>
  </section>;
}
