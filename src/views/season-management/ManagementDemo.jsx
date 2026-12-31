import {newPeerHelp,revisePeerHelp,peerHelpVisible} from '../../utils/peerHelp';
import MenuCustomizer from '../../components/MenuCustomizer';
import { useWorkspaceMenu } from '../../hooks/useWorkspaceMenu';
import { menuGroupId, orderMenu } from '../../utils/workspaceMenu';
import { useVisualTheme } from '../../hooks/useVisualTheme';
import VisualThemeToggle from '../../components/VisualThemeToggle';
import LogoNewGears from '../../components/LogoNewGears';
import { useEffect, useRef, useState } from 'react';
import { Archive, BookOpen, CalendarDays, Columns3, FlaskConical, House, Mail, RotateCcw, Settings2, ShieldCheck, Timer, Trophy, Users, Zap } from 'lucide-react';
import { ManagementToday } from './ManagementToday';
import { ManagementConduct } from './ManagementConduct';
import ManagementDirectory from './ManagementDirectory';
import { ActionButton, ActionForm } from './ManagementControls';
import { createDemoStore, DEMO_DAY, DEMO_SEASON, demoStorage } from './demoStore';
import { DemoAgenda, DemoLogbook } from './DemoRecords';
import DemoKanban from './DemoKanban';
import DemoStudents from './DemoStudents';
import {SelectionCenterDemo} from '../../components/SelectionCenter';
import SeasonXp from './SeasonXp';
import MailTestPanel from './MailTestPanel';
import { TaskFeedback } from './TeamTools';
import TrainingHubView from '../TrainingHubView';
import CompetitionHubView from '../CompetitionHubView';
import EngineeringEvidenceArchive from '../../components/EngineeringEvidenceArchive';
import WeeklyCoachSummary from '../../components/WeeklyCoachSummary';
import { buildRadarSource } from '../../utils/rubricRadar';
import { buildDossierSource } from '../../utils/tournamentDossier';
import { updateMissionTrack, MAX_MISSION_TRACKS } from '../../utils/missionTests';
import EngineeringDecisions from '../../components/EngineeringDecisions';
import TeamInventory from '../../components/TeamInventory';
import { emptyInventory, updateInventory } from '../../utils/teamInventory';
import { reviseDecisionList } from '../../utils/engineeringDecisions';
import TeamSkills from '../../components/TeamSkills';
import GuardianPortalCoach from '../../components/GuardianPortalCoach';
import { appendSkillHistory, emptySkills } from '../../utils/teamSkills';
import { newCompetitionPlan } from '../../utils/competition';
import { DialogSurface } from '../../components/InterfacePrimitives';
import { isHandoffEvent, makeHandoffEvent } from '../../utils/rotationHandoff';
import { isTeamMemoryEvent } from '../../utils/teamMemoryEvents';
import { isMemberManualEvent,currentMemberManual,nextMemberManual,memberManualEvent,manualEventId } from '../../utils/memberManual';
import MemberManual from '../../components/MemberManual';
import { isCompetitionVersionEvent, currentCompetitionVersion, nextCompetitionVersion, competitionVersionEvent } from '../../utils/competitionVersion';
import './management.css';

const groups = [
  ['Rotina da equipe', [['overview', 'Hoje', House], ['member_manual','Manual do integrante',BookOpen], ['kanban', 'Kanban', Columns3], ['logbook', 'Diário', BookOpen], ['agenda', 'Agenda', CalendarDays], ['students', 'Alunos', Users]]],
  ['Acompanhamento', [['training', 'Treino', Timer], ['xp', 'XP da equipe', Zap], ['discipline', 'Convivência', ShieldCheck], ['competition', 'Competição', Trophy], ['engineering', 'Oficina', FlaskConical], ['skills', 'Desenvolvimento', Users], ['weekly_summary','Resumo semanal',CalendarDays]]],
  ['Gestão', [['settings', 'Avisos e suplentes', Settings2], ['guardian_portal','Família e gestão',Users], ['outbox', 'Caixa de teste', Mail], ['transition', 'Testar virada', Archive]]],
];
const technicalTabs = new Set(['students', 'settings', 'outbox', 'transition','weekly_summary','guardian_portal']);
const demoMorning = Date.parse(DEMO_DAY + 'T12:10:00Z');

export default function ManagementDemo({ currentSeasonName = 'Temporada FLL', embedded = false, tokenForCoach, publicPreview = false }) {
  const [theme, toggleTheme] = useVisualTheme();
  const [store] = useState(createDemoStore);
  const [model, setModel] = useState(() => store.snapshot());
  const [taskStore] = useState(() => store.taskStore(setModel));
  const [role, setRole] = useState('technical');
  const [studentId, setStudentId] = useState('ana');
  const [page, setPage] = useState(() => {
    const start = !embedded && new URLSearchParams(window.location.search).get('testar');
    return new Map([['email', 'outbox'], ['ocorrencia', 'discipline'], ['gestao', 'settings'], ['xp', 'xp'], ['competicao', 'competition'], ['kanban', 'kanban'], ['familia','guardian_portal'],['manual','member_manual']]).get(start) || 'overview';
  });
  const [openTask, setOpenTask] = useState('');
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
  const season = { ...DEMO_SEASON, name: model.nextName || DEMO_SEASON.name };
  const save = (next) => setModel(store.save(next));
  const missionTestModel=useRef({model,save});
  missionTestModel.current={model,save};
  const [missionTestPreview]=useState(()=>{
    const listeners=new Set();
    const rows=()=>Object.values(missionTestModel.current.model.missionTestDemo||{});
    const notify=()=>{const tracks=rows();for(const listener of listeners)listener({ready:true,tracks:tracks.slice(0,MAX_MISSION_TRACKS),partial:tracks.length>MAX_MISSION_TRACKS});};
    return {
      subscribe:({onData})=>{listeners.add(onData);notify();return ()=>listeners.delete(onData);},
      save:async({seasonId,trackId,expectedRevision,input})=>{
        const current=missionTestModel.current;
        const tracks=current.model.missionTestDemo||{};
        const next=updateMissionTrack(tracks[trackId],input,{seasonId,trackId,expectedRevision,now:DEMO_DAY+'T12:10:00Z'});
        const modelNext={...current.model,missionTestDemo:{...tracks,[trackId]:next}};
        current.save(modelNext);missionTestModel.current={...current,model:modelNext};notify();return next;
      }
    };
  });
  const openWork = (id) => { setOpenTask(id); setCreating(false); setPage('kanban'); };
  function navigate(id) {
    setOpenTask(''); setCreating(false); setPage(id);
  }
  const competitionRecord = model.competitionRecord || previousCompetition(model.competition);
  const demoTasks=model.tasks.map(task=>({...task,seasonId:season.id}));
  const demoDiary=model.entries.map(entry=>({...entry,seasonId:season.id}));
  const demoRadarSources=technical?{
    loaded:true,sources:[
      ...demoDiary.map(entry=>buildRadarSource('diary',entry,season.id)),
      ...(model.engineeringDemo||[{id:'demo-robot',name:'Robô Aurora (fictício)',version:'V1',changes:'Chassi reforçado',testResult:'',date:DEMO_DAY,seasonId:season.id,kind:'robot'}]).map(entry=>buildRadarSource(entry.kind==='attachment'?'attachment':'robot',{...entry,seasonId:season.id},season.id)),
      ...(model.engineeringDecisions?.entries||[]).map(entry=>buildRadarSource('decision',{...entry,seasonId:season.id,path:'demo/decisions/'+entry.id},season.id)),
    ].filter(Boolean),dossierSources:[
      ...demoDiary.map(entry=>buildDossierSource('diary',entry,season.id)),
      ...(model.engineeringDemo||[{id:'demo-robot',name:'Robô Aurora (fictício)',version:'V1',changes:'Chassi reforçado',testResult:'',date:DEMO_DAY,seasonId:season.id,kind:'robot'}]).map(entry=>buildDossierSource(entry.kind==='attachment'?'attachment':'robot',{...entry,seasonId:season.id},season.id)),
      ...(model.engineeringDecisions?.entries||[]).map(entry=>buildDossierSource('decision',{...entry,seasonId:season.id,path:'demo/decisions/'+entry.id},season.id)),
      ...Object.entries(model.trainingAssessments||{}).flatMap(([key,entry])=>[
        ...['first','second','result'].map(block=>entry.evidence?.[block]?buildDossierSource('training',{...entry.evidence[block],id:key,path:'demo/training/'+key+'/'+block,seasonId:season.id,date:entry.date,photo:model.trainingPhotos?.[key+'/'+block]},season.id):null),
        buildDossierSource('presentation',{...entry,id:key,path:'demo/training/'+key,seasonId:season.id},season.id)
      ])
    ].filter(Boolean),unavailable:[],truncated:[]
  }:undefined;
  const scope = 'preview/' + model.scope + '/' + (technical ? 'coach' : currentId);
  const menu = useWorkspaceMenu('demo:' + (technical ? 'coach' : (student?.id || 'none')));
  const visibleGroups = orderMenu(groups.map(([label,items]) => ({
    id:menuGroupId(label), label, items:orderMenu(items.filter(([id])=>technical || !technicalTabs.has(id)).map(([id,name,Icon])=>({id,label:id==='xp'&&!technical?'Meu XP':name,Icon})),menu.prefs.tabs)
  })).filter(group=>group.items.length),menu.prefs.groups);
  const favoriteTabs = menu.prefs.favorites.map(id=>visibleGroups.flatMap(group=>group.items).find(tab=>tab.id===id)).filter(Boolean);
  const renderNav = ({id,label,Icon}, favorite=false) => <button type="button" key={id} aria-label={favorite?`${label} (favorito)`:undefined} aria-current={id===page?'page':undefined} onClick={()=>navigate(id)}><Icon size={17}/>{label}{id==='outbox'&&model.inbox.length>0&&<span className="smg-nav-count">{model.inbox.length}</span>}</button>;


  return <div className="smg-demo-frame"><div className={'smg smg-demo' + (technical ? ' smg-demo--technical' : '') + (embedded ? ' smg-demo--embedded' : '')} role={embedded ? undefined : 'main'}>
    <header className="smg-demo-header">
      <div className="smg-demo-brand"><span className="smg-demo-mark"><LogoNewGears /></span><div><strong>New Gears</strong><small>Prévia da próxima temporada</small></div></div>
      <div className="smg-actions smg-demo-controls" role="group" aria-label="Controles da simulação">
        <span className="smg-preview-label"><FlaskConical size={15} aria-hidden="true" /> Dados fictícios</span>
        <label className="smg-select"><span>Perfil</span><select aria-label="Perfil" value={role} onChange={(event) => { setRole(event.target.value); navigate('overview'); }}><option value="technical">Técnico</option><option value="student" disabled={!active.length}>Aluno</option></select></label>
        {!technical && <label className="smg-select"><span>Aluno</span><select aria-label="Aluno" value={student?.id || ''} onChange={(event) => setStudentId(event.target.value)}>{active.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>}
        <VisualThemeToggle theme={theme} onToggleTheme={toggleTheme} compact /><ActionButton onClick={() => setResetOpen(true)}><RotateCcw size={16} aria-hidden="true" /> Reiniciar teste</ActionButton>
      </div>
    </header>
    {resetOpen && <DialogSurface className="smg smg-preview-dialog" closeButton onClose={() => setResetOpen(false)}>
      <h2>Reiniciar a simulação?</h2>
      <p>Os registros fictícios voltam ao estado inicial. O cadastro dos e-mails da gestão fica salvo neste navegador.</p>
      <div className="smg-actions"><ActionButton primary onClick={() => { setModel(store.reset()); setResetOpen(false); setRole('technical'); navigate('overview'); }}>Reiniciar dados</ActionButton><ActionButton onClick={() => setResetOpen(false)}>Cancelar</ActionButton></div>
    </DialogSurface>}
    <div className="smg-demo-customizer"><MenuCustomizer key={technical?'coach':student?.id} groups={visibleGroups} favorites={favoriteTabs} {...menu}/></div>
    <nav ref={navigation} className="smg-demo-nav" aria-label="Áreas da prévia">
      {favoriteTabs.length>0 && <div className="smg-nav-group" aria-label="Favoritos"><span>Seus atalhos</span>{favoriteTabs.map(tab=>renderNav(tab,true))}</div>}
      {visibleGroups.map(group=> <div className="smg-nav-group" key={group.id}><span>{group.label}</span>{group.items.map(tab=>renderNav(tab))}</div>)}
    </nav>
    <section className="smg-demo-main" aria-label="Prévia da equipe">
      {['overview', 'discipline', 'settings', 'xp'].includes(page) && <DemoManagementArea key={scope + '/' + page} {...{ store, taskStore, setModel, model, season, page, technical, student, tokenForCoach, publicPreview }} navigate={navigate} openWork={openWork} newTask={() => { navigate('kanban'); setCreating(true); }} />}
      {page === 'outbox' && technical && <div className="smg"><div className="smg-panel smg-trial"><div><h3><Mail size={19} /> Testar a confirmação de uma ocorrência</h3><p>{publicPreview ? "Use um aluno fictício para simular avisos, sem enviar mensagens reais." : "Use o cadastro fictício de um aluno e receba o aviso no seu e-mail."}</p></div><ActionButton primary onClick={() => navigate('discipline')}>Abrir Convivência</ActionButton></div>{publicPreview ? <p className="smg-notebox">Esta é uma prévia fictícia. Nenhum e-mail real será enviado.</p> : <MailTestPanel tokenForCoach={tokenForCoach} />}<DemoInbox mail={model.inbox} /></div>}
      {page === 'transition' && technical && <DemoTransition model={model} currentSeasonName={currentSeasonName} onSave={(next) => setModel(store.save(next))} openToday={() => navigate('overview')} />}
      {page === 'kanban' && <DemoKanban key={scope + openTask} store={taskStore} selected={openTask} creating={creating} onFocusHandled={() => setCreating(false)} {...{ model, technical, student, save }} />}
      {page === 'logbook' && <DemoLogbook key={scope} {...{ model, technical, student, save }} onOpenTask={openWork} />}
      {page === 'agenda' && <DemoAgenda key={scope} {...{ model, technical, student, save }} onOpenTask={openWork} />}
      {page === 'member_manual' && <MemberManual key={scope} preview seasonId={season.id} events={model.events.filter(isMemberManualEvent)} technical={technical} students={technical?model.students:[]} user={technical?{type:'admin'}:{type:'student',studentId:student?.id,uid:student?.id}}
        onPublish={technical?async input=>{const fresh=store.snapshot(),previous=currentMemberManual(fresh.events,season.id);const next=nextMemberManual({...input,previous,now:new Date(DEMO_DAY+'T12:10:00Z')});const id=manualEventId(season.id,next.revision);save({...fresh,events:[...fresh.events,{...memberManualEvent(next,season.id),id}]});return {...next,id};}:null}
        onRead={async ({eventId})=>{const receipts=Object.values(store.snapshot().manualAcknowledgements?.[eventId]||{});return technical?receipts:receipts.filter(row=>row.studentId===student?.id);}}
        onAcknowledge={technical?null:async ({eventId,confirmed})=>{const fresh=store.snapshot(),current=currentMemberManual(fresh.events,season.id);if(!confirmed||!active.some(row=>row.id===student?.id)||current?.id!==eventId)throw Error('Confirme a edição atual no seu perfil fictício.');const old=fresh.manualAcknowledgements?.[eventId]?.[student.id];if(old)return old;const receipt={studentId:student.id,at:DEMO_DAY+'T12:10:00Z'};save({...fresh,manualAcknowledgements:{...fresh.manualAcknowledgements,[eventId]:{...fresh.manualAcknowledgements?.[eventId],[student.id]:receipt}}});return receipt;}}/>}
      {page === 'students' && technical && <><SelectionCenterDemo model={model} save={save} seasonId={season.id} today={DEMO_DAY}/><DemoStudents model={model} save={save} /></>}
      {page === 'training' && <TrainingHubView key={scope} generalSeason storage={demoStorage} scope={scope} onNavigate={navigate} />}
      {page === 'competition' && <CompetitionHubView key={scope} generalSeason storage={demoStorage} scope={scope} canManage={technical} seasonName={season.name} students={model.students} seasonId={season.id} officialVersion={currentCompetitionVersion(model.events,season.id)} officialVersionReady radarSourceOverride={demoRadarSources} missionTestPreview={technical?missionTestPreview:undefined} tasks={technical ? demoTasks : demoTasks.filter(task => task.participants?.some(person=>person.id===student?.id))} today={DEMO_DAY} onOpenTask={openWork} onNavigate={navigate} record={competitionRecord} onSave={async ({ plan, mutationId }) => {
        const record = { revision: (competitionRecord?.revision || 0) + 1, plan, mutationId };
        save({ ...model, competitionRecord: record });
        return record;
      }} />}
      {page === 'weekly_reports' && <section className="smg-panel"><h2>Relatórios semanais</h2><p>A simulação não consulta nem envia relatórios reais. No painel da equipe, os relatórios publicados ficam disponíveis para vincular ao radar.</p><ActionButton onClick={()=>navigate('competition')}>Voltar à competição</ActionButton></section>}
      {page === 'weekly_summary' && technical && <WeeklyCoachSummary user={{type:'admin'}} seasonId={season.id} today={DEMO_DAY} tasks={demoTasks} tasksReady diary={demoDiary} diaryReady reportsReady={false} onNavigate={navigate} showReportsNavigation={false}/> }
      {page === 'engineering' && <DemoEngineering model={model} save={save} technical={technical} seasonId={season.id} onNavigate={navigate}/>}
      {page === 'guardian_portal' && technical && <DemoGuardian model={model} save={save} seasonId={season.id} demoStore={store} setModel={setModel}/> }
      {page === 'skills' && <DemoSkills key={scope} model={model} save={save} technical={technical} student={student} seasonId={season.id} onNavigate={navigate}/>}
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
  </div></div>;
}

function DemoManagementArea({ store, taskStore, setModel, model, season, page, technical, student, tokenForCoach, publicPreview, navigate, openWork, newTask }) {
  const [api] = useState(() => store.client(technical, technical ? '' : student?.id, setModel));
  if (page === 'xp') return <SeasonXp {...{ api, technical, student, season }} store={taskStore} user={technical ? { type: 'admin', name: 'Técnico de teste' } : null} />;
  if (page === 'discipline') return <ManagementConduct preview={technical && !publicPreview ? { tokenForCoach } : null} api={api} students={model.students} date={DEMO_DAY} {...{ student, technical, season }} onNavigate={navigate} />;
  if (page === 'settings') return technical && <ManagementDirectory api={api} students={model.students} onNavigate={navigate} demo />;
  return <ManagementToday api={api} date={DEMO_DAY} now={demoMorning} preview students={model.students} tasks={model.tasks} events={model.events.filter(event=>!isTeamMemoryEvent(event))} handoffs={model.events.filter(isHandoffEvent)} onPublishHandoff={technical ? async input=>{
    const current=store.snapshot();
    const record={...makeHandoffEvent({...input,seasonId:season.id,startDate:season.startDate}),id:input.id};
    if(!current.events.some(event=>event.id===record.id))setModel(store.save({...current,events:[...current.events,record]}));
    return record;
  }:null} onWithdrawHandoff={technical ? async note=>{const current=store.snapshot();setModel(store.save({...current,events:current.events.filter(event=>event.id!==note.id)}));}:null} attendance={model.attendance} attendanceSessions={technical && !model.activated ? [{ date: "2027-02-01", presentIds: ["leo"] }, { date: "2027-02-08", presentIds: ["leo"] }, { date: "2027-02-15", presentIds: ["leo"] }] : []} {...{ season, technical, student }} onNavigate={navigate} onOpenTask={openWork} onNewTask={newTask} />;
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
      const archive = { students: model.students, tasks: model.tasks, events: model.events, entries: model.entries, trainingAssessments: model.trainingAssessments, trainingPhotos: model.trainingPhotos, occurrences: Object.values(model.members).reduce((sum, person) => sum + person.occurrences.length, 0) };
      const directory = { ...model.directory, reserves: [] };
      const tasks = values.has('carry') ? model.tasks.filter((task) => task.status !== 'done')
        .map((task) => ({ ...task, participants: [], author: null, assigneeId: '', ...(task.block && { block: { ...task.block, helpFromId: '' } }) })) : [];
      onSave({ ...model, scope: crypto.randomUUID(), entries: [], events: values.has('carryEvents') ? model.events.filter((event) => !isTeamMemoryEvent(event) && event.status !== 'concluido') : [], competitionRecord: null, competition: {}, taskDocuments: {}, attendance: { presentIds: [] }, students, tasks, nextName, archive, directory, activated: true, members: {}, inbox: [], days: {}, trainingAssessments: {}, trainingPhotos: {}, engineeringDemo:[], engineeringDecisions:{revision:0,entries:[]}, inventoryDemo:emptyInventory(), skillDemo:{}, selectionDemo:{}, manualAcknowledgements:{}, peerHelpDemo:[] });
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


function DemoEngineering({model,save,technical,seasonId,onNavigate}){
  const items=model.engineeringDemo||[{id:'demo-robot',name:'Robô Aurora (fictício)',version:'V1',changes:'Chassi reforçado',testResult:'',date:DEMO_DAY,seasonId,kind:'robot'}];
  const [draft,setDraft]=useState(null);
  const decisionModel=useRef({model,save});
  decisionModel.current={model,save};
  const [decisionStore]=useState(()=>({
    subscribe:({onData})=>{onData(decisionModel.current.model.engineeringDecisions||{revision:0,entries:[]});return ()=>{};},
    save:async ({entry,edit,expectedRevision})=>{
      const previous=decisionModel.current.model.engineeringDecisions||{revision:0,entries:[]};
      if(previous.revision!==expectedRevision)throw Error('O diário fictício mudou. Reabra a decisão.');
      const next={revision:previous.revision+1,entries:reviseDecisionList(previous.entries,entry,{edit})};
      decisionModel.current.save({...decisionModel.current.model,engineeringDecisions:next});
      return next;
    }
  }));
  const [inventoryStore]=useState(()=>({
    subscribe:({onData})=>{onData(decisionModel.current.model.inventoryDemo||emptyInventory());return ()=>{};},
    save:async({item,event,editMetadata,expectedRevision})=>{
      const before=decisionModel.current.model.inventoryDemo||emptyInventory();
      if(before.revision!==expectedRevision)throw Error('Inventário fictício atualizado. Reabra o registro.');
      const next=updateInventory(before,{item,event,editMetadata});
      decisionModel.current.save({...decisionModel.current.model,inventoryDemo:next});
      return next;
    }
  }));
  const versionEvents=model.events.filter(isCompetitionVersionEvent);
  async function saveVersion(input){
    const record=nextCompetitionVersion({...input,previous:currentCompetitionVersion(versionEvents,seasonId),robots:items.filter(i=>i.kind==='robot'),attachments:items.filter(i=>i.kind==='attachment'),now:new Date(DEMO_DAY+'T12:10:00Z')});
    const event={...competitionVersionEvent(record,seasonId),id:'version-'+seasonId+'-'+record.revision};
    save({...model,events:[...model.events,event]});return record;
  }
  const open=(kind,item)=>setDraft(item||{id:crypto.randomUUID(),kind,seasonId,date:DEMO_DAY,name:'',version:'V1',changes:'',testResult:''});
  return <><p className="smg-callout">Simulação: registros técnicos fictícios, sem envio ou armazenamento de fotos reais.</p><EngineeringEvidenceArchive seasonId={seasonId} versionEvents={versionEvents} onSaveVersion={technical?saveVersion:null} preview isAdmin={technical} robotVersions={items.filter(i=>i.kind==='robot')} attachments={items.filter(i=>i.kind==='attachment')} onOpenRobot={()=>open('robot')} onOpenAttachment={()=>open('attachment')} onOpenRobotEdit={i=>open('robot',i)} onOpenAttachmentEdit={i=>open('attachment',i)} onOpenDiary={()=>onNavigate('logbook')} onOpenTraining={()=>onNavigate('overview')}/>
    {technical&&<EngineeringDecisions preview store={decisionStore} user={{type:'admin',uid:'demo-coach'}} seasonId={seasonId} today={DEMO_DAY} robotVersions={items.filter(i=>i.kind==='robot')} attachments={items.filter(i=>i.kind==='attachment')}/>}
    {technical&&<TeamInventory preview store={inventoryStore} user={{type:'admin',uid:'demo-coach'}} seasonId={seasonId} today={DEMO_DAY}/>}
    {draft&&technical&&<DialogSurface closeButton onClose={()=>setDraft(null)}><h2>Registro fictício de {draft.kind==='robot'?'robô':'garra'}</h2><form className="smg-stack" onSubmit={event=>{event.preventDefault();save({...model,engineeringDemo:[...items.filter(i=>i.id!==draft.id),draft]});setDraft(null);}}>
      {[['name','Nome'],['version','Versão'],['changes','Mudança'],['testResult','Resultado do teste']].map(([key,label])=><label className="smg-select" key={key}>{label}<input required={key!=='testResult'} maxLength={key==='name'?100:1200} value={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.value})}/></label>)}
      <p>Na oficina real, você poderá anexar a foto; a simulação mantém essa pendência.</p><button type="submit" className="ng-button">Salvar registro fictício</button></form></DialogSurface>}</>;
}
function DemoSkills({model,save,technical,student,seasonId,onNavigate}){
  const state=useRef({model,save}); state.current={model,save};
  const [store]=useState(()=>({
    subscribe:({studentId,includeHistory,onData})=>{const row=state.current.model.skillDemo?.[studentId];if(!row||includeHistory){onData(row||null);}else{const {history,evidence,levels,...rest}=row;const {autonomy,...basicLevels}=levels;onData({...rest,levels:basicLevels});}return ()=>{};},
    save:async ({studentId,record,expectedRevision})=>{
      const current=state.current.model.skillDemo?.[studentId];
      if((current?.revision||0)!==expectedRevision)throw Error('Registro fictício atualizado. Reabra a página.');
      const revision=expectedRevision+1;const saved={...emptySkills(),...record,revision,history:appendSkillHistory(current),updatedAt:new Date().toISOString()};state.current.save({...state.current.model,skillDemo:{...state.current.model.skillDemo,[studentId]:saved}});
      return saved;
    }
  }));
  const [peerHelpStore]=useState(()=>({
    subscribe:({user,seasonId,onData})=>{onData((state.current.model.peerHelpDemo||[]).filter(row=>row.seasonId===seasonId&&peerHelpVisible(row,user.studentId,user.type==='admin')));return ()=>{};},
    save:async ({user,seasonId,action,id,expectedRevision,learnerId,mentorId,topic,goal,practiceDate,reflection})=>{
      const model=state.current.model,rows=model.peerHelpDemo||[],coach=user.type==='admin',owner=user.studentId,stamp=new Date().toISOString();
      let next;
      if(action==='create'){
        if(!coach&&owner!==learnerId)throw Error('Escolha seu próprio cadastro.');
        next={...newPeerHelp({seasonId,learner:model.students.find(s=>s.id===learnerId),topic,goal,stamp}),id:crypto.randomUUID()};
      }else{
        const before=rows.find(row=>row.id===id&&row.seasonId===seasonId);
        if(!before||before.revision!==expectedRevision)throw Error('Registro fictício atualizado.');
        next=revisePeerHelp(before,{action,mentor:model.students.find(s=>s.id===mentorId),practiceDate,reflection,coach,owner,stamp});
      }
      state.current.save({...model,peerHelpDemo:[...rows.filter(row=>row.id!==next.id),next]});return next.id;
    }
  }));
  return <><p className="smg-callout">Simulação com alunos fictícios. Nenhum dado real de desenvolvimento é acessado.</p><TeamSkills store={store} peerHelpStore={peerHelpStore} user={technical?{type:'admin'}:{type:'student',studentId:student?.id}} seasonId={seasonId} students={model.students} student={student} onNavigate={onNavigate}/></>;
}

function DemoGuardian({model,save,seasonId,demoStore,setModel}){
  const ref=useRef({model,save});ref.current={model,save};
  const [readDemo]=useState(()=>({...demoStore.client(true,'',setModel),
    readWeek:async({studentId,week,through})=>Object.values(ref.current.model.trainingAssessments||{}).filter(r=>r.studentId===studentId&&r.date>=week&&r.date<=through)
  }));
  const [store]=useState(()=>({
    load:async({studentId})=>ref.current.model.guardianPortalDemo?.[studentId]||null,
    publish:async({studentId,record,expectedRevision})=>{
      const existing=ref.current.model.guardianPortalDemo?.[studentId];
      if((existing?.summary.revision||0)!==expectedRevision)throw Error('Resumo fictício mudou.');
      const value={id:existing?.id||crypto.randomUUID(),active:existing?.active??true,grants:existing?.grants||[],summary:{...record,revision:expectedRevision+1,updatedAt:new Date().toISOString()}};
      ref.current.save({...ref.current.model,guardianPortalDemo:{...ref.current.model.guardianPortalDemo,[studentId]:value}});return value.id;
    },
    grant:async({studentId,email,role,active})=>{
      const current=ref.current.model.guardianPortalDemo[studentId];const grant={email,role,active};
      ref.current.save({...ref.current.model,guardianPortalDemo:{...ref.current.model.guardianPortalDemo,[studentId]:{...current,grants:[...current.grants.filter(item=>item.email!==email),grant]}}});
    },
    setActive:async({studentId,active})=>ref.current.save({...ref.current.model,guardianPortalDemo:{...ref.current.model.guardianPortalDemo,[studentId]:{...ref.current.model.guardianPortalDemo[studentId],active}}})
  }));
  return <><p className="smg-callout">Acompanhamento fictício, sem autenticação ou envio de e-mail. Use endereços inventados, não dados pessoais reais.</p><GuardianPortalCoach demo store={store} students={model.students} user={{type:'admin'}} seasonId={seasonId} today={DEMO_DAY} startDate={DEMO_SEASON.startDate} readDemo={readDemo} tasks={model.tasks.map(task=>({...task,seasonId}))} tasksReady sessions={model.activated?[]:['2027-02-01','2027-02-03','2027-02-08','2027-02-10'].map(date=>({date,seasonId,presentIds:['ana','leo'],absentIds:['bia']}))} attendanceReady/></>;
}
