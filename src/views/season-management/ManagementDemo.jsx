import { useState } from 'react';
import { Archive, BookOpen, CalendarDays, Columns3, FlaskConical, House, Mail, RotateCcw, Settings2, ShieldCheck, Timer, Trophy, Users } from 'lucide-react';
import { ManagementToday } from './ManagementToday';
import { ManagementConduct } from './ManagementConduct';
import ManagementDirectory from './ManagementDirectory';
import { ActionButton, ActionForm } from './ManagementControls';
import { createDemoStore, DEMO_DAY, DEMO_SEASON, demoStorage } from './demoStore';
import { DemoAgenda, DemoLogbook } from './DemoRecords';
import DemoKanban from './DemoKanban';
import DemoStudents from './DemoStudents';
import MailTestPanel from './MailTestPanel';
import { TaskFeedback } from './TeamTools';
import TrainingHubView from '../TrainingHubView';
import CompetitionHubView from '../CompetitionHubView';
import { newCompetitionPlan } from '../../utils/competition';
import './management.css';

const groups = [
  ['Rotina da equipe', [['overview', 'Hoje', House], ['kanban', 'Kanban', Columns3], ['logbook', 'Diário', BookOpen], ['agenda', 'Agenda', CalendarDays], ['students', 'Alunos', Users]]],
  ['Acompanhamento', [['training', 'Treino', Timer], ['discipline', 'Convivência', ShieldCheck], ['competition', 'Competição', Trophy]]],
  ['Gestão', [['settings', 'Avisos e suplentes', Settings2], ['outbox', 'Caixa de teste', Mail], ['transition', 'Testar virada', Archive]]],
];
const technicalTabs = new Set(['students', 'settings', 'outbox', 'transition']);

export default function ManagementDemo({ currentSeasonName = 'Temporada FLL', embedded = false, tokenForCoach }) {
  const [store] = useState(createDemoStore);
  const [model, setModel] = useState(() => store.snapshot());
  const [taskStore] = useState(() => store.taskStore(setModel));
  const [role, setRole] = useState('technical');
  const [studentId, setStudentId] = useState('ana');
  const [page, setPage] = useState(() => !embedded && new URLSearchParams(window.location.search).get('testar') === 'email' ? 'outbox' : 'overview');
  const [openTask, setOpenTask] = useState('');
  const [creating, setCreating] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const technical = role === 'technical';
  const active = model.students.filter((person) => person.status !== 'inactive');
  const student = active.find((person) => person.id === studentId) || active[0];
  const currentId = technical ? '' : student?.id;
  const season = { ...DEMO_SEASON, name: model.nextName || DEMO_SEASON.name };
  const save = (next) => setModel(store.save(next));
  const openWork = (id) => { setOpenTask(id); setCreating(false); setPage('kanban'); };
  function navigate(id) {
    setOpenTask(''); setCreating(false); setPage(id);
  }
  const competitionRecord = model.competitionRecord || previousCompetition(model.competition);
  const scope = 'preview/' + model.scope + '/' + (technical ? 'coach' : currentId);

  return <div className={'smg smg-demo' + (embedded ? ' smg-demo--embedded' : '')} role={embedded ? undefined : 'main'}>
    <header className="smg-demo-header">
      <div className="smg-demo-brand"><span className="smg-demo-mark"><FlaskConical size={25} /></span><div><strong>New Gears</strong><small>Prévia da próxima temporada</small></div></div>
      <div className="smg-actions">
        <span className="smg-preview-label">Dados fictícios</span>
        <label className="smg-select">Perfil<select aria-label="Perfil" value={role} onChange={(event) => { setRole(event.target.value); navigate('overview'); }}><option value="technical">Técnico</option><option value="student" disabled={!active.length}>Aluno</option></select></label>
        {!technical && <label className="smg-select">Aluno<select aria-label="Aluno" value={student?.id || ''} onChange={(event) => setStudentId(event.target.value)}>{active.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>}
        <ActionButton onClick={() => setResetOpen(!resetOpen)}><RotateCcw size={16} /> Reiniciar teste</ActionButton>
      </div>
    </header>
    {resetOpen && <div className="smg-callout"><div><p>Voltar aos dados fictícios iniciais?</p><div className="smg-actions"><ActionButton primary onClick={() => { setModel(store.reset()); setResetOpen(false); setRole('technical'); navigate('overview'); }}>Reiniciar dados</ActionButton><ActionButton onClick={() => setResetOpen(false)}>Cancelar</ActionButton></div></div></div>}
    <nav className="smg-demo-nav" aria-label="Áreas da prévia">{groups.map(([group, items]) => {
      const visible = items.filter(([id]) => technical || !technicalTabs.has(id));
      return visible.length > 0 && <div className="smg-nav-group" key={group}><span>{group}</span>{visible.map(([id, label, Icon]) =>
        <button type="button" key={id} aria-current={id === page ? 'page' : undefined} onClick={() => navigate(id)}><Icon size={17} />{label}{id === 'outbox' && model.inbox.length > 0 && <span className="smg-nav-count">{model.inbox.length}</span>}</button>)}</div>;
    })}</nav>
    <section className="smg-demo-main" aria-label="Prévia da equipe">
      {['overview', 'discipline', 'settings'].includes(page) && <DemoManagementArea key={scope + '/' + page} {...{ store, setModel, model, season, page, technical, student }} navigate={navigate} openWork={openWork} newTask={() => { navigate('kanban'); setCreating(true); }} />}
      {page === 'outbox' && technical && <div className="smg"><MailTestPanel tokenForCoach={tokenForCoach} /><DemoInbox mail={model.inbox} /></div>}
      {page === 'transition' && technical && <DemoTransition model={model} currentSeasonName={currentSeasonName} onSave={(next) => setModel(store.save(next))} openToday={() => navigate('overview')} />}
      {page === 'kanban' && <DemoKanban key={scope + openTask} store={taskStore} selected={openTask} creating={creating} onFocusHandled={() => setCreating(false)} {...{ model, technical, student, save }} />}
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

function DemoManagementArea({ store, setModel, model, season, page, technical, student, navigate, openWork, newTask }) {
  const [api] = useState(() => store.client(technical, technical ? '' : student?.id, setModel));
  if (page === 'discipline') return <ManagementConduct api={api} students={model.students} date={DEMO_DAY} {...{ student, technical, season }} onNavigate={navigate} />;
  if (page === 'settings') return technical && <ManagementDirectory api={api} students={model.students} onNavigate={navigate} demo />;
  return <ManagementToday api={api} date={DEMO_DAY} students={model.students} tasks={model.tasks} events={model.events} attendance={model.attendance} {...{ season, technical, student }} onNavigate={navigate} onOpenTask={openWork} onNewTask={newTask} />;
}

function previousCompetition(legacy) {
  if (!legacy?.title && !legacy?.program && !legacy?.rules) return null;
  const plan = newCompetitionPlan({ generalSeason: true });
  plan.event = { ...plan.event, name: legacy.title || plan.event.name, program: legacy.program || '', rulebookUrl: legacy.rules || '' };
  return { revision: 1, plan };
}

function DemoInbox({ mail }) {
  return <section className="smg-panel">
    <h2>Avisos simulados da equipe</h2><p className="smg-muted">Confirme uma ocorrência para simular avisos ao técnico, à gestão e ao aluno.</p>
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
      {model.archive && <details className="smg-detail"><summary>Consultar histórico simulado</summary>
        <p>{model.archive.students.length} cadastros preservados · {model.archive.tasks.length} tarefas arquivadas · {model.archive.occurrences} registros de convivência</p>
        <p>{model.archive.events?.length || 0} compromissos e {model.archive.entries?.length || 0} registros do diário arquivados.</p>
        {model.archive.tasks.length > 0 && <ul className="smg-rule-list">{model.archive.tasks.map((task) => <li key={task.id}>{task.text}</li>)}</ul>}
      </details>}
      <ActionButton primary onClick={openToday}>Abrir Hoje</ActionButton></> : <ActionForm onAction={async (values) => {
      const studentIds = values.getAll('keep');
      if (!studentIds.length) throw new Error('Selecione pelo menos um integrante.');
      const students = model.students.map((person) => ({ ...person, status: studentIds.includes(person.id) ? 'active' : 'inactive' }));
      const nextName = values.get('name').trim();
      if (!nextName) throw new Error('Informe o nome do próximo ciclo.');
      const archive = { students: model.students, tasks: model.tasks, events: model.events, entries: model.entries, occurrences: Object.values(model.members).reduce((sum, person) => sum + person.occurrences.length, 0) };
      const directory = { ...model.directory, reserves: model.directory.reserves.filter((item) => !studentIds.includes(item.studentId)) };
      onSave({ ...model, scope: crypto.randomUUID(), entries: [], events: values.has('carryEvents') ? model.events.filter((event) => event.status !== 'concluido') : [], competitionRecord: null, competition: {}, taskDocuments: {}, attendance: { presentIds: [] }, students, tasks: values.has('carry') ? model.tasks.filter((task) => task.status !== 'done') : [], nextName, archive, directory, activated: true, members: {}, inbox: [], days: {} });
    }}>
      <label>Nome do próximo ciclo<input name="name" required maxLength={80} defaultValue={DEMO_SEASON.name} /></label>
      <fieldset className="smg-inset"><legend>Integrantes que seguem</legend>{model.students.map((person) => <label className="smg-checkbox" key={person.id}><input type="checkbox" name="keep" value={person.id} defaultChecked={person.status !== 'inactive'} />{person.name}</label>)}</fieldset>
      <label className="smg-checkbox"><input type="checkbox" name="carry" /> Levar tarefas abertas para o novo ciclo</label>
      <label className="smg-checkbox"><input type="checkbox" name="carryEvents" /> Levar compromissos abertos para o novo ciclo</label>
      <label className="smg-checkbox"><input type="checkbox" required /> Conferi a equipe e as pendências</label>
      <ActionButton type="submit" primary>Simular arquivamento e ativação</ActionButton>
    </ActionForm>}
  </section>;
}

