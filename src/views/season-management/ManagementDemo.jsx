import { useEffect, useRef, useState } from 'react';
import { Archive, BookOpen, CalendarDays, Columns3, FlaskConical, House, Mail, RotateCcw, Settings2, ShieldCheck, Timer, Trophy, Users, Zap } from 'lucide-react';
import { ManagementToday } from './ManagementToday';
import { ManagementConduct } from './ManagementConduct';
import ManagementDirectory from './ManagementDirectory';
import { ActionButton, ActionForm } from './ManagementControls';
import { createDemoStore, DEMO_DAY, DEMO_REVIEW_STUDENT, DEMO_SEASON, demoStorage } from './demoStore';
import ReminderInbox from '../../components/ReminderInbox';
import { addCalendarDays, teamDay } from '../../utils/seasonManagement';
import { mondayOf } from '../../utils/trainingAssessment';
import { DemoAgenda, DemoLogbook } from './DemoRecords';
import DemoKanban from './DemoKanban';
import DemoStudents from './DemoStudents';
import SeasonXp from './SeasonXp';
import MailTestPanel from './MailTestPanel';
import { TaskFeedback } from './TeamTools';
import TrainingHubView from '../TrainingHubView';
import CompetitionHubView from '../CompetitionHubView';
import { newCompetitionPlan } from '../../utils/competition';
import { DialogSurface } from '../../components/InterfacePrimitives';
import './management.css';

const groups = [
  ['Rotina da equipe', [['overview', 'Hoje', House], ['kanban', 'Kanban', Columns3], ['logbook', 'Diário', BookOpen], ['agenda', 'Agenda', CalendarDays], ['students', 'Alunos', Users]]],
  ['Acompanhamento', [['training', 'Treino', Timer], ['xp', 'XP da equipe', Zap], ['discipline', 'Convivência', ShieldCheck], ['competition', 'Competição', Trophy]]],
  ['Gestão', [['settings', 'Avisos e suplentes', Settings2], ['outbox', 'Caixa de teste', Mail], ['transition', 'Testar virada', Archive]]],
];
const technicalTabs = new Set(['students', 'settings', 'outbox', 'transition']);
const demoMorning = Date.parse(DEMO_DAY + 'T12:10:00Z');
const reviewClock = [
  { value: DEMO_DAY + 'T11:50:00Z', label: '08h50 · Antes do prazo' },
  { value: DEMO_DAY + 'T12:16:00Z', label: '09h16 · Depois do prazo' },
  { value: DEMO_DAY + 'T12:40:00Z', label: '09h40 · Avaliação de ontem' },
  { value: DEMO_DAY + 'T12:55:00Z', label: '09h55 · Avaliação pendente' },
  { value: DEMO_DAY + 'T13:15:00Z', label: '10h15 · Segundo registro' },
  { value: DEMO_DAY + 'T14:10:00Z', label: '11h10 · Preparar apresentação' },
  { value: addCalendarDays(DEMO_DAY, 1) + 'T12:40:00Z', label: 'Dia seguinte · Reposição diária' },
  { value: addCalendarDays(mondayOf(DEMO_DAY), 7) + 'T11:00:00Z', label: 'Segunda seguinte · Avaliação' },
  { value: addCalendarDays(mondayOf(DEMO_DAY), 14) + 'T11:00:00Z', label: 'Outra segunda · Reposição' },
];

export default function ManagementDemo({ currentSeasonName = 'Temporada FLL', embedded = false, tokenForCoach }) {
  const [trainingScenario] = useState(() => !embedded && new URLSearchParams(window.location.search).get('testar') === 'avaliacao');
  const [simulatedClock, setSimulatedClock] = useState(reviewClock[0].value);
  const [store] = useState(() => createDemoStore(trainingScenario));
  const [model, setModel] = useState(() => store.snapshot());
  const [taskStore] = useState(() => store.taskStore(setModel));
  const [role, setRole] = useState(() => {
    const studentView = trainingScenario && new URLSearchParams(window.location.search).get('perfil') === 'aluno';
    return studentView && model.students.some((person) => person.status !== 'inactive') ? 'student' : 'technical';
  });
  const [studentId, setStudentId] = useState(trainingScenario ? DEMO_REVIEW_STUDENT.id : 'ana');
  const [page, setPage] = useState(() => {
    const start = !embedded && new URLSearchParams(window.location.search).get('testar');
    return new Map([['email', 'outbox'], ['ocorrencia', 'discipline'], ['gestao', 'settings'], ['xp', 'xp'], ['competicao', 'competition'], ['kanban', 'kanban']]).get(start) || 'overview';
  });
  const [openTask, setOpenTask] = useState('');
  const [showWorkload, setShowWorkload] = useState(false);
  const [creating, setCreating] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const navigation = useRef(null);
  useEffect(() => {
    const menu = navigation.current;
    const selected = menu?.querySelector('[aria-current="page"]');
    if (!selected || menu.scrollWidth <= menu.clientWidth) return;
    const menuBounds = menu.getBoundingClientRect();
    const selectedBounds = selected.getBoundingClientRect();
    if (selectedBounds.left < menuBounds.left || selectedBounds.right > menuBounds.right) {
      menu.scrollLeft += selectedBounds.left - menuBounds.left - (menu.clientWidth - selectedBounds.width) / 2;
    }
  }, [page, role]);
  const technical = role === 'technical';
  const active = model.students.filter((person) => person.status !== 'inactive');
  const student = active.find((person) => person.id === studentId) || active[0];
  const currentId = technical ? '' : student?.id;
  const simulationNow = trainingScenario ? simulatedClock : undefined;
  const now = simulationNow ? Date.parse(simulationNow) : demoMorning;
  const date = teamDay(new Date(now));
  const season = { ...DEMO_SEASON, name: model.nextName || DEMO_SEASON.name };
  const save = (next) => setModel(store.save(next));
  const openWork = (id) => { navigate('kanban'); setOpenTask(id); };
  const openWorkload = () => { navigate('kanban'); setShowWorkload(true); };
  function navigate(id) {
    setOpenTask(''); setShowWorkload(false); setCreating(false); setPage(id);
  }
  const competitionRecord = model.competitionRecord || previousCompetition(model.competition);
  const scope = 'preview/' + model.scope + '/' + (technical ? 'coach' : currentId);

  return <div className={'smg smg-demo' + (technical ? ' smg-demo--technical' : '') + (embedded ? ' smg-demo--embedded' : '')} role={embedded ? undefined : 'main'}>
    <header className="smg-demo-header">
      <div className="smg-demo-brand"><span className="smg-demo-mark"><FlaskConical size={25} /></span><div><strong>New Gears</strong><small>Prévia da próxima temporada</small></div></div>
      <div className="smg-actions">
        <span className="smg-preview-label">Dados fictícios</span>
        <a className="smg-link" href="/previa-2027/selecao/"><BookOpen size={17} aria-hidden="true" /> Guia da seleção</a>
        <label className="smg-select">Perfil<select aria-label="Perfil" value={role} onChange={(event) => { setRole(event.target.value); navigate('overview'); }}><option value="technical">Técnico</option><option value="student" disabled={!active.length}>Aluno</option></select></label>
        {!technical && <label className="smg-select">Aluno<select aria-label="Aluno" value={student?.id || ''} onChange={(event) => setStudentId(event.target.value)}>{active.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>}
        <ActionButton onClick={() => setResetOpen(!resetOpen)}><RotateCcw size={16} /> Reiniciar teste</ActionButton>
      </div>
    </header>
    {resetOpen && <DialogSurface className="smg smg-preview-dialog" closeButton onClose={() => setResetOpen(false)}>
      <h2>Reiniciar a simulação?</h2>
      <p>Os registros fictícios voltam ao estado inicial. O cadastro dos e-mails da gestão fica salvo neste navegador.</p>
      <div className="smg-actions"><ActionButton primary onClick={() => {
        setModel(store.reset()); setResetOpen(false); setRole('technical'); setStudentId(trainingScenario ? DEMO_REVIEW_STUDENT.id : 'ana');
        setSimulatedClock(reviewClock[0].value); navigate('overview');
      }}>Reiniciar dados</ActionButton><ActionButton onClick={() => setResetOpen(false)}>Cancelar</ActionButton></div>
    </DialogSurface>}
    <nav ref={navigation} className="smg-demo-nav" aria-label="Áreas da prévia">{groups.map(([group, items]) => {
      const visible = items.filter(([id]) => technical || !technicalTabs.has(id));
      return visible.length > 0 && <div className="smg-nav-group" key={group}><span>{group}</span>{visible.map(([id, label, Icon]) =>
        <button type="button" key={id} aria-current={id === page ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={17} />{id === 'xp' && !technical ? 'Meu XP' : label}{id === 'outbox' && model.inbox.length > 0 && <span className="smg-nav-count">{model.inbox.length}</span>}</button>)}</div>;
    })}</nav>
    <section className="smg-demo-main" aria-label="Prévia da equipe">
      {trainingScenario && <section className="smg-panel smg-split" aria-label="Cenário de teste">
        <div><h2>Teste de prazo e XP</h2><p className="smg-muted">Teste o prazo das 09h15 com Alex. Às 09h40, avalie a montagem do Alex e a pesquisa da Ana. Mude para o perfil Aluno para registrar o treino de hoje.</p></div>
        <label className="smg-select">Relógio da simulação<select value={simulatedClock} onChange={(event) => setSimulatedClock(event.target.value)}>
          {reviewClock.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </section>}
      {!trainingScenario && page === 'overview' && technical && !embedded && <a className="smg-link" href="/previa-2027/?testar=avaliacao">Testar prazos e avaliação com XP</a>}
      <ReminderInbox user={technical ? { type: 'admin' } : { type: 'student', studentId: student?.id }} seasonId={season.id}
        tasks={model.tasks} students={model.students} simulatedNow={now}
        onOpen={(tab, taskId) => taskId ? openWork(taskId) : navigate(tab)} />
      {['overview', 'discipline', 'settings', 'xp'].includes(page) && <DemoManagementArea key={scope + '/' + page} {...{ store, taskStore, setModel, model, season, page, technical, student, tokenForCoach, date, now, simulationNow }} navigate={navigate} openWork={openWork} onOpenWorkload={openWorkload} newTask={() => { navigate('kanban'); setCreating(true); }} />}
      {page === 'outbox' && technical && <div className="smg"><div className="smg-panel smg-trial"><div><h3><Mail size={19} /> Testar a confirmação de uma ocorrência</h3><p>Use o cadastro fictício de um aluno e receba o aviso no seu e-mail.</p></div><ActionButton primary onClick={() => navigate('discipline')}>Abrir Convivência</ActionButton></div><MailTestPanel tokenForCoach={tokenForCoach} /><DemoInbox mail={model.inbox} /></div>}
      {page === 'transition' && technical && <DemoTransition model={model} currentSeasonName={currentSeasonName} onSave={(next) => setModel(store.save(next))} openToday={() => navigate('overview')} />}
      {page === 'kanban' && <DemoKanban key={scope + '/' + openTask + '/' + showWorkload} store={taskStore} selected={openTask} initialShowWorkload={showWorkload} creating={creating} onFocusHandled={() => setCreating(false)} {...{ model, technical, student, save, date, now }} />}
      {page === 'logbook' && <DemoLogbook key={scope} {...{ model, technical, student, save }} onOpenTask={openWork} />}
      {page === 'agenda' && <DemoAgenda key={scope} {...{ model, technical, student, save }} onOpenTask={openWork} />}
      {page === 'students' && technical && <DemoStudents model={model} save={save} />}
      {page === 'training' && <TrainingHubView key={scope} generalSeason storage={demoStorage} scope={scope} onNavigate={navigate} />}
      {page === 'competition' && <CompetitionHubView key={scope} generalSeason storage={demoStorage} scope={scope} canManage={technical} seasonName={season.name} students={model.students} onNavigate={navigate} record={competitionRecord} onSave={async ({ plan, mutationId }) => {
        const record = { revision: (competitionRecord?.revision || 0) + 1, plan, mutationId };
        save({ ...model, competitionRecord: record });
        return record;
      }} />}
      {page === 'feedback' && !technical && <TaskFeedback tasks={model.tasks} students={model.students} student={student} onOpenTask={openWork} />}
      {technical && ['rotation', 'attendance'].includes(page) && <section className="smg-panel"><h2>{page === 'rotation' ? 'Rodízio' : 'Chamada'}</h2>
        <ul className="smg-stack">{active.map((person) => <li key={person.id} className="smg-notebox"><strong>{person.name}</strong>
          {page === 'rotation' ? <p>{person.station || 'Sem estação'}</p> : <label className="smg-checkbox"><input type="checkbox" checked={model.attendance.presentIds.includes(person.id)} onChange={(event) => {
            const presentIds = model.attendance.presentIds.filter((id) => id !== person.id);
            if (event.target.checked) presentIds.push(person.id);
            save({ ...model, attendance: { presentIds } });
          }} /> Presente</label>}</li>)}</ul>{page === 'rotation' && <ActionButton onClick={() => navigate('students')}>Alterar estações em Alunos</ActionButton>}
      </section>}
    </section>
  </div>;
}

function DemoManagementArea({ store, taskStore, setModel, model, season, page, technical, student, tokenForCoach, date, now, simulationNow, navigate, openWork, newTask, onOpenWorkload }) {
  const [api] = useState(() => store.client(technical, technical ? '' : student?.id, setModel));
  if (page === 'xp') return <SeasonXp {...{ api, technical, student, season }} store={taskStore} user={technical ? { type: 'admin', name: 'Técnico de teste' } : null} />;
  if (page === 'discipline') return <ManagementConduct preview={technical ? { tokenForCoach } : null} api={api} students={model.students} date={DEMO_DAY} {...{ student, technical, season }} onNavigate={navigate} />;
  if (page === 'settings') return technical && <ManagementDirectory api={api} students={model.students} onNavigate={navigate} demo />;
  return <ManagementToday {...{ api, date, now, simulationNow }} preview students={model.students} tasks={model.tasks} events={model.events} attendance={model.attendance} {...{ season, technical, student }} onNavigate={navigate} onOpenTask={openWork} onNewTask={newTask} onOpenWorkload={onOpenWorkload} />;
}

function previousCompetition(legacy) {
  if (!legacy?.title && !legacy?.program && !legacy?.rules) return null;
  const plan = newCompetitionPlan({ generalSeason: true });
  plan.event = { ...plan.event, name: legacy.title || plan.event.name, program: legacy.program || '', rulebookUrl: legacy.rules || '' };
  return { revision: 1, plan };
}

function DemoInbox({ mail }) {
  return <section className="smg-panel">
    <h2>Avisos simulados da equipe</h2><p className="smg-muted">Confirme uma ocorrência para simular o aviso. Após a virada, a simulação inclui os e-mails cadastrados da gestão.</p>
    <div className="smg-stack">{mail.map((item) => <details open key={item.studentId + '/' + item.id} className="smg-detail">
      <summary>{item.message.subject}</summary><p>Envelopes individuais: {item.recipients.join(', ')}</p><p className="smg-preline">{item.message.text}</p>
    </details>)}</div>
    {mail.length === 0 && <p className="smg-notebox">Nenhum aviso simulado.</p>}
  </section>;
}

function DemoTransition({ model, currentSeasonName, onSave, openToday }) {
  return <section className="smg-panel">
    <h2>Simular encerramento</h2>
    <p className="smg-muted">A simulação usa exclusivamente os dados de teste desta aba.</p>
    <p className="smg-notebox">{currentSeasonName} · {model.activated ? 'Histórico simulado' : 'Ciclo em andamento'}</p>
    {model.activated ? <><p className="smg-text-good">{model.nextName} ativada na simulação.</p>
      {!model.students.some((person) => person.status !== 'inactive') && <p className="smg-notebox">O próximo ciclo está sem alunos ativos. Abra Alunos para cadastrar quem passar pelo processo seletivo.</p>}
      {model.archive && <details className="smg-detail"><summary>Consultar histórico simulado</summary>
        <p>{model.archive.students.length} cadastros preservados · {model.archive.tasks.length} tarefas arquivadas · {model.archive.occurrences} registros de convivência</p>
        <p>{model.archive.events?.length || 0} compromissos e {model.archive.entries?.length || 0} registros do diário arquivados.</p>
        {model.archive.tasks.length > 0 && <ul className="smg-rule-list">{model.archive.tasks.map((task) => <li key={task.id}>{task.text}</li>)}</ul>}
      </details>}
      <ActionButton primary onClick={openToday}>Abrir Hoje</ActionButton></> : <ActionForm onAction={async (values) => {
      const students = model.students.map((person) => ({ ...person, status: 'inactive' }));
      const nextName = values.get('name').trim();
      if (!nextName) throw new Error('Informe o nome do próximo ciclo.');
      const archive = { students: model.students, tasks: model.tasks, events: model.events, entries: model.entries, trainingAssessments: model.trainingAssessments, trainingReviews: model.trainingReviews, trainingReviewDays: model.trainingReviewDays, trainingPhotos: model.trainingPhotos, occurrences: Object.values(model.members).reduce((sum, person) => sum + person.occurrences.length, 0) };
      const directory = { ...model.directory, reserves: [] };
      const tasks = values.has('carry') ? model.tasks.filter((task) => task.status !== 'done')
        .map((task) => ({ ...task, participants: [], author: null, assigneeId: '', ...(task.block && { block: { ...task.block, helpFromId: '' } }) })) : [];
      onSave({ ...model, scope: crypto.randomUUID(), entries: [], events: values.has('carryEvents') ? model.events.filter((event) => event.status !== 'concluido') : [], competitionRecord: null, competition: {}, taskDocuments: {}, attendance: { presentIds: [] }, students, tasks, nextName, archive, directory, activated: true, members: {}, inbox: [], days: {}, trainingAssessments: {}, trainingReviews: {}, trainingReviewDays: {}, trainingPhotos: {} });
    }}>
      <label>Nome do próximo ciclo<input name="name" required maxLength={80} defaultValue={DEMO_SEASON.name} /></label>
      <p className="smg-notebox">A equipe começa vazia para o próximo processo seletivo. Os cadastros de teste ficam no histórico simulado.</p>
      <label className="smg-checkbox"><input type="checkbox" name="carry" /> Levar tarefas abertas para o novo ciclo</label>
      <label className="smg-checkbox"><input type="checkbox" name="carryEvents" /> Levar compromissos abertos para o novo ciclo</label>
      <label className="smg-checkbox"><input type="checkbox" required /> Conferi o arquivamento e as pendências</label>
      <ActionButton type="submit" primary>Simular arquivamento e ativação</ActionButton>
    </ActionForm>}
  </section>;
}

