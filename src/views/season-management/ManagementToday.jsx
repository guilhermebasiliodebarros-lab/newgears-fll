import { useState } from 'react';
import { TrainingDraftNotice, PendingTrainingDraft } from './TrainingDraft';
import { useTrainingDraft, ensureTrainingOnline } from './useTrainingDraft';
import { quickClosingPayload, parseClosingEvidence, closureEvidenceOptions, closureEvidenceMax, closingPrior } from '../../utils/quickClosing';
import { BookOpen, CalendarDays, CirclePause, ClipboardCheck, Clock3, Flag, LifeBuoy, Target, Users, Wrench } from 'lucide-react';
import { TEAM_TIME_ZONE, TRAINING_BLOCKS, showDay, teamDay } from '../../utils/seasonManagement';
import { taskParticipants } from '../../utils/teamProcesses';
import { xpProgress } from '../../utils/seasonXp';
import { briefingTasks } from '../../utils/workspaceBriefing';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import CoachWorkQueue from './CoachWorkQueue';
import TrainingAssessment from './TrainingAssessment';
import { useManagementResource } from './useManagementResource';
import { TeamTools } from './TeamTools';
import RotationHandoff from './RotationHandoff';
import './trainingFocus.css';
import { publishRotationHandoff, withdrawRotationHandoff } from '../../services/rotationHandoff';

const statusLabels = { todo: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluída' };
const noSession = { records: [] };
const trainingClock = new Intl.DateTimeFormat('pt-BR', { timeZone: TEAM_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export function ManagementToday({ api, season, date, now, preview = false, technical, student, students = [], tasks = [], events = [], attendance, attendanceSessions = [], isTrainingDay = true, onOpenTask, onNavigate, onNewTask, db, user, handoffs = [], onPublishHandoff, onWithdrawHandoff }) {
  const [focusMode, setFocusMode] = useState(false);
  const focus = !technical && Boolean(student?.id) && focusMode;
  const openPanel = id => { setFocusMode(false); requestAnimationFrame(()=>{const panel=document.getElementById(id);panel?.scrollIntoView({block:"start"});panel?.focus({preventScroll:true});}); };
  const progress = !technical && student ? xpProgress(student.xp) : null;
  const pending = briefingTasks(tasks, { student, technical, students, today: date });
  const prioritiesList = technical ? pending.filter((task) => task.status !== 'review' && (!task.block || task.block.resolvedAt)) : pending;
  const canRecordToday = Boolean(season.startDate && date >= season.startDate);
  const daily = useManagementResource(api, { section: 'daily', date }, Boolean(api && canRecordToday));
  const records = (daily.data || noSession).records;
  const time = technical && canRecordToday && isTrainingDay && Number.isFinite(now) && teamDay(now) === date ? trainingClock.format(now) : '';
  const schedule = <TrainingSchedule {...{ time, preview, technical }} />;
  const owner = !technical && student?.id && (preview ? api?.draftScope && `demo:${api.draftScope}:${student.id}` : user?.type==='student' && user?.uid && String(user.studentId)===String(student.id) && `student:${user.uid}:${student.id}`);
  const draftScope = owner ? {owner,season:season.id,day:date} : null;
  const assessment = <TrainingAssessment focus={focus} focusProps={{ student, students, tasks:prioritiesList, scheduled:isTrainingDay&&canRecordToday, closingAvailable:Boolean(api&&daily.data&&canRecordToday), onExit:()=>openPanel("ativar-modo-foco"), onTask:id=>{setFocusMode(false);onOpenTask(id);}, onKanban:()=>{setFocusMode(false);onNavigate("kanban");}, onAssessment:()=>openPanel("avaliacao-do-treino"), onClosing:()=>openPanel("fechamento-do-treino") }} draftScope={draftScope} {...{ api, date, technical, students, now, preview, onNavigate, attendanceSessions }} startDate={season.startDate} />;
  const handoff = <RotationHandoff {...{api, season, date, technical, handoffs, onNavigate}} onPublish={onPublishHandoff || (api && db && user?.type==='admin' ? input=>publishRotationHandoff({ ...input, db, user, seasonId:season.id }): null)} onWithdraw={onWithdrawHandoff || (api && db && user?.type==='admin' ? note=>withdrawRotationHandoff({ db, user, seasonId:season.id, note }): null)} />;
  const tools = <TeamTools {...{ technical, student, students, tasks, events, date, onNavigate }} />;
  const priorities = <section className="smg-panel smg-today-priorities" aria-label={technical ? 'Prioridades da equipe' : 'Suas prioridades'}>
    <h3><Wrench size={19} /> {technical ? 'Missões do treino · sugestões' : 'Minhas missões do treino'}</h3>
    <p className="smg-muted">Escolham até três entregas possíveis. As sugestões vêm do quadro de tarefas; combinem os responsáveis e ajustem a lista no Kanban. Não é uma meta de quantidade.</p>
    {prioritiesList.length > 0 ? <ul className="smg-stack">
      {prioritiesList.slice(0, 3).map((task) => <li className="smg-task" key={task.id}>
        <div><strong>{task.text}</strong><p>{statusLabels[task.status] || 'A fazer'}{task.dueDate ? ' · ' + showDay(task.dueDate) : ''}</p>
          {task.completionCriteria && <p>Como saber que deu certo: {task.completionCriteria}</p>}
          <p>Responsáveis: {taskParticipants(task, students).map(person => person.name).join(', ') || 'A combinar'}</p>
          {task.block && !task.block.resolvedAt && <span className="smg-text-warn">Impedimento: {task.block.reason}</span>}
        </div>
        <ActionButton onClick={() => onOpenTask(task.id)}>Abrir</ActionButton>
      </li>)}
    </ul> : <p className="smg-muted">{technical ? 'Nenhuma tarefa disponível para executar.' : 'Você está sem tarefa aberta. Combine a próxima atividade com o técnico.'}</p>}
    <div className="smg-actions"><ActionButton onClick={() => onNavigate('kanban')}>Combinar tarefas e responsáveis</ActionButton><ActionButton onClick={() => onNavigate('training')}>Planejar foco</ActionButton></div>
    {!technical && <details className="smg-detail"><summary>Terminei minha tarefa</summary><p>Combine com o técnico uma atividade de apoio: repetir um teste, documentar uma descoberta ou ajudar outra frente.</p></details>}
  </section>;

  return <section className={'smg smg-today' + (technical ? ' smg-today--technical' : '')} aria-label="Painel de hoje">
    <div className="ng-focus-standard" hidden={focus}><header className="smg-hero">
      <div className="smg-hero-copy"><p className="smg-kicker"><CalendarDays size={16} /> {showDay(date)} · {season.name}</p>
        <h2>{technical ? 'Manhã da equipe' : 'Seu treino de hoje'}</h2>
        {!technical && <p>Confira sua responsabilidade e registre o resultado antes do fechamento.</p>}
      </div>
      {technical ? <p className="smg-coach-attendance"><Users size={16} aria-hidden="true" /> {attendance ? 'Presentes na chamada: ' + (attendance.presentIds?.length ?? 0) : 'Chamada pendente'}</p> : <div className="smg-hours" aria-label="Horários da manhã">
        <Clock3 size={23} /><span>Treino</span><strong>07h às 11h</strong>
        <span>Envio do resumo das 10h40 às 11h; avaliação oral das 11h às 11h20. Depois, tempo livre até as aulas às 12h40.</span>
      </div>}
      <div className="smg-actions smg-hero-actions">
        {!technical && student?.id && <ActionButton id="ativar-modo-foco" primary onClick={()=>setFocusMode(true)}><Target size={17}/> Modo foco do treino</ActionButton>}
        {technical && <ActionButton primary onClick={onNewTask}><Flag size={17} /> Nova tarefa</ActionButton>}
        <ActionButton primary={!technical} disabled={technical && !canRecordToday} onClick={() => onNavigate(technical ? 'attendance' : 'kanban')}><ClipboardCheck size={17} /> {technical ? 'Abrir chamada' : 'Minhas tarefas'}</ActionButton>
        {technical ? <ActionButton onClick={() => onNavigate('discipline')}><Users size={17} /> Convivência</ActionButton> : <ActionButton onClick={() => onNavigate('feedback')}><BookOpen size={17} /> Meu feedback</ActionButton>}
        {!technical && canRecordToday && api && daily.data && <ActionButton onClick={() => {
          const panel = document.getElementById('fechamento-do-treino');
          panel?.scrollIntoView({ block: 'start' });
          panel?.focus({ preventScroll: true });
        }}><Clock3 size={16}/> Fechamento em 3 min</ActionButton>}
        <ActionButton onClick={() => {
          const panel = document.getElementById('avaliacao-do-treino');
          panel?.scrollIntoView({ block: 'start' });
          panel?.focus({ preventScroll: true });
        }}>Avaliação do treino</ActionButton>
      </div>
    </header>

    {progress && <button className="smg-xp-shortcut" type="button" onClick={() => onNavigate('xp')}>
      <span>Meu XP · {progress.level}</span>
      <progress max="100" value={progress.percent} aria-label="Progresso no nível" />
      <strong>{progress.xp.toLocaleString('pt-BR')} XP</strong><span>Ver extrato →</span>
    </button>}
    {!technical && tools}

    {!season.startDate && <div className="smg-callout smg-split"><p>O próximo ciclo está preparado. A data do primeiro treino está em aberto.</p>{technical && <ActionButton onClick={() => onNavigate('rotation')}>Definir data de início</ActionButton>}</div>}
    {season.startDate && !canRecordToday && <p className="smg-callout">Primeiro dia do ciclo em {showDay(season.startDate)}.</p>}
    {canRecordToday && !isTrainingDay && <p className="smg-callout">Hoje não há treino previsto na escala. Abaixo estão os horários dos dias de treino.</p>}

    {handoff}</div>
    {technical ? <>
      <div className="smg-coach-layout">
        {schedule}
        <div className="smg-coach-work">
          <CoachWorkQueue {...{ pending, students, records, api, date, daily, onNewTask, onOpenTask }} />
          {priorities}
        </div>
        {assessment}
        <section className="smg-panel smg-coach-tools" aria-label="Acesso rápido às ferramentas">
          <h3><Wrench size={19} /> Acesso rápido</h3>
          {tools}
        </section>
        {records.some((record) => record.closing || record.help?.answeredAt) && <CoachHistory records={records} />}
      </div>
    </> : <>{assessment}<div hidden={focus} className="ng-focus-standard"><div className="smg-grid">{schedule}{priorities}</div></div></>}

    <div hidden={focus} className="ng-focus-standard">{!technical && canRecordToday && (api ? <><ResourceState resource={daily} />
      {!daily.data && daily.error && <PendingTrainingDraft scope={draftScope} kind="closing"/>}
      {daily.data && <StudentDaily key={date + owner} draftScope={draftScope} record={records[0]} api={api} onRefresh={daily.refresh} onNavigate={onNavigate} />}
    </> : <div className="smg-callout"><LifeBuoy size={20} /> Pedidos privados de ajuda e fechamento individual ficam disponíveis no acesso autenticado. Você também pode usar o Diário.</div>)}</div>
  </section>;
}

function TrainingSchedule({ time, preview, technical }) {
  const [expanded, setExpanded] = useState(false);
  const showDetails = !technical || expanded;
  return <section className="smg-panel smg-training-schedule" aria-label="Programação do treino">
    <div className="smg-split">
      <h3><Clock3 size={19} /> Programação da manhã</h3>
      <div className="smg-actions smg-schedule-actions">
        {technical && <ActionButton aria-expanded={expanded} aria-controls="programacao-da-manha" onClick={() => setExpanded(value => !value)}>{expanded ? 'Recolher orientações' : 'Ver orientações'}</ActionButton>}
        <a className="smg-link" href="https://codex-previa-avaliacao-xp.newgears-fll.pages.dev/previa-2027/selecao/" target="_blank" rel="noopener"><BookOpen size={17} aria-hidden="true" /> Guia da seleção</a>
      </div>
    </div>
    {time && <p className="smg-schedule-clock"><time dateTime={time}>{time}</time> · {preview ? 'Horário simulado' : 'Horário de Brasília'}</p>}
    <ol id="programacao-da-manha" className="smg-schedule">
      {TRAINING_BLOCKS.map((block) => {
        const current = time >= block.start && time < block.end;
        return <li key={block.start} className={block.pause ? 'smg-break' : ['10:40','11:00'].includes(block.start) ? 'smg-assessment-slot' : undefined} aria-current={current ? 'time' : undefined}>
          <div className="smg-time">{block.pause && <CirclePause size={15} aria-hidden="true" />}{block.start}–{block.end}</div>
          <div><strong>{block.title}</strong>{current && <span className="smg-schedule-now">Agora</span>}{showDetails && <p>{block.detail}</p>}</div>
        </li>;
      })}
    </ol>
    <p className="smg-notebox">Água, banheiro e outras necessidades são permitidos durante o treino. Peça ao técnico antes de sair.</p>
  </section>;
}

function StudentDaily({ record, api, onRefresh, onNavigate, draftScope }) {
  return <div className="smg-grid">
    <section className="smg-panel">
      <h3><LifeBuoy size={19} /> Pedir ajuda</h3>
      {record?.help && <div className="smg-notebox"><strong>{record.help.answeredAt ? 'Orientação do técnico' : 'Aguardando retorno'}</strong><p>{record.help.response || record.help.message}</p></div>}
      {(!record?.help || record.help.answeredAt) && <ActionForm onAction={(form) => api.write({ action: 'help', message: form.get('message') })} onSuccess={(_, form) => { form.reset(); onRefresh(); }}>
        <label>O que está impedindo seu avanço?<textarea name="message" rows={2} required minLength={3} maxLength={300} /></label>
        <ActionButton type="submit" primary>Enviar pedido</ActionButton>
      </ActionForm>}
    </section>
    <QuickClosing draftScope={draftScope} record={record?.closing} api={api} onRefresh={onRefresh} onNavigate={onNavigate}/>

  </div>;
}

function QuickClosing({record,api,onRefresh,onNavigate,draftScope}){
 const previous=parseClosingEvidence(record?.learned);
 const draft = useTrainingDraft(draftScope,'closing',{ delivered:record?.delivered||'',next:record?.next||'',evidenceStatus:previous.status,evidence:previous.text });
 const status=draft.fields.evidenceStatus;
 const evidence=draft.fields.evidence;
 return <section className="smg-panel smg-quick-closing" id="fechamento-do-treino" tabIndex={-1} aria-labelledby="quick-closing-heading">
    <h3 id="quick-closing-heading"><BookOpen size={19}/> Fechamento do treino · 3 min</h3>
    <p className="smg-muted">Três respostas rápidas nos últimos 10 minutos de organização. Não é prova: até um teste que falhou merece registro. No rodízio, informe a versão e o teste para que o técnico possa aproveitar este fechamento na passagem de bastão.</p>
    {record&&<p className="smg-text-good" role="status">{draft.pending?'Fechamento anterior registrado; alterações ainda não enviadas.':'Fechamento registrado.'}</p>}
    <TrainingDraftNotice draft={draft}/><ActionForm onAction={form=>{draft.persist();ensureTrainingOnline();return api.write(quickClosingPayload(form,record));}} onSuccess={()=>{draft.clear();onRefresh();}} successText="Fechamento salvo.">
      <label>1. O que fiz e qual foi o resultado?<textarea name="delivered" rows={2} minLength={3} maxLength={300} required placeholder="Ex.: Testei a garra V2; funcionou 4 de 5 vezes." value={draft.fields.delivered} onChange={e=>draft.change({delivered:e.target.value})}/></label>
      <fieldset className="smg-quick-evidence">
       <legend>2. O que aconteceu com a evidência?</legend>
       {closureEvidenceOptions.map(option=><label key={option.value} className="smg-checkbox"><input type="radio" name="evidenceStatus" required value={option.value} checked={status===option.value} onChange={()=>draft.change({evidenceStatus:option.value,...(status==='legacy'?{evidence:''}:{})})}/>{option.label}</label>)}
       {previous.status==='legacy'&&<label className="smg-checkbox"><input type="radio" name="evidenceStatus" required value="legacy" checked={status==='legacy'} onChange={()=>draft.change({evidenceStatus:'legacy'})}/> Manter aprendizado anterior, ainda sem referência</label>}
       {closingPrior(record?.learned)&&<p className="smg-notebox">Aprendizado anterior preservado: {closingPrior(record?.learned)}</p>}
       {['recorded','pending'].includes(status)&&<label>{status==='recorded'?'Onde está a foto, anexo ou registro real?':'O que faltou registrar?'}<textarea name="evidence" rows={2} required minLength={3} maxLength={Math.max(0,closureEvidenceMax(status,record?.learned))} value={evidence} onChange={e=>draft.change({evidence:e.target.value})} placeholder={status==='recorded'?'Ex.: Foto no Diário de hoje, garra V2.':'Ex.: Falta a foto do equipamento antes de desmontar.'}/></label>}
       <p className="smg-muted">Use somente uma referência real. Se não registrou, informe a pendência; não invente uma foto antiga.</p>
      </fieldset>
      <label>3. Qual é o próximo passo?<textarea name="next" rows={2} minLength={3} maxLength={300} required placeholder="Ex.: Ajustar a mola e repetir o teste." value={draft.fields.next} onChange={e=>draft.change({next:e.target.value})}/></label>
      <ActionButton type="submit" primary>{record?'Atualizar fechamento':'Salvar fechamento'}</ActionButton>
    </ActionForm>
    <details className="smg-detail"><summary>Onde registrar a evidência?</summary><div className="smg-actions"><ActionButton onClick={()=>onNavigate('kanban')}>Registrar na tarefa</ActionButton><ActionButton onClick={()=>onNavigate('logbook')}>Abrir diário</ActionButton></div><p>Se precisar navegar, salve primeiro como pendente e atualize a referência depois.</p></details>
 </section>;
}

function CoachHistory({ records }) {
  return <section className="smg-panel">
    <h3><BookOpen size={19} /> Respostas e fechamentos</h3>
    <ul className="smg-stack">{records.filter((record) => record.closing || record.help?.answeredAt).map((record) => <li key={record.studentId} className="smg-notebox">
      <strong>{record.studentName}</strong>
      {record.help?.answeredAt && <div><p>{record.help.message}</p><p className="smg-text-good">{record.help.response}</p></div>}
      {record.closing && <details className="smg-detail"><summary>Fechamento registrado</summary><dl><dt>Resultado</dt><dd>{record.closing.delivered}</dd><dt>{parseClosingEvidence(record.closing.learned).label}</dt><dd>{parseClosingEvidence(record.closing.learned).text}</dd>{parseClosingEvidence(record.closing.learned).prior&&<><dt>Aprendizado anterior</dt><dd>{parseClosingEvidence(record.closing.learned).prior}</dd></>}<dt>Próximo passo</dt><dd>{record.closing.next}</dd></dl></details>}
    </li>)}</ul>
  </section>;
}
