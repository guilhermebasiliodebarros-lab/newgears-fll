import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BarChart3, Calendar, CheckCircle, ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Clock, ListTodo, Loader2, Pencil, Search, Tag, Target, Timer, Trash2, UserCheck, UserCircle, UserPlus, Users, UserX, X, Zap } from 'lucide-react';
import { STATION_KEYS } from '../constants/workspace';
import { TASK_XP } from '../utils/seasonXp';
import { buildInitialKanbanTaskDraft, resolveTaskTagFromStation, TRAINING_TASKS } from '../utils/kanban';
import { taskParticipants } from '../utils/teamProcesses';
import { taskMatchesAttention } from '../utils/workflowImprovements';
import TaskGearReward from '../components/TaskGearReward';
import { GEAR_GRANT_MAX } from '../utils/gearGrants';
import { normalizeKanbanTasks } from '../utils/workspaceRecords';
import DraftForm from '../components/DraftForm';
import TaskDetailsEditor from '../components/TaskDetailsEditor';
import WorkloadPanel from '../components/WorkloadPanel';
import { getAgendaDayOffset, parseAgendaDate } from '../utils/agenda';
import { teamDay, teamTime } from '../utils/seasonManagement';
import { taskDeadlineLabel, taskDeadlinePassed, validTaskTime } from '../utils/taskDeadlines';

const stageLabels = { todo: 'A fazer', doing: 'Em andamento', review: 'Em revisão', done: 'Concluídas' };
const stageIcons = { todo: ListTodo, doing: Clock, review: ClipboardCheck, done: CheckCircle };
const advanceLabels = { doing: 'Começar tarefa', review: 'Enviar para revisão', done: 'Aprovar tarefa' };
const taskPriorities = { urgente: 'Urgente', alta: 'Alta', normal: 'Normal', baixa: 'Baixa' };

function SeasonCardSummary({ task, deadline, authors, blocked }) {
  const StageIcon = stageIcons[task.status];
  const finished = task.status === 'done';
  return <>
    <h4 className="ng-task-card-title">{task.text}</h4>
    <dl className="ng-task-card-meta">
      <div><dt><UserCircle size={14} aria-hidden="true" /> Responsável</dt><dd>{authors.join(', ') || 'Sem responsável'}</dd></div>
      <div><dt><Calendar size={14} aria-hidden="true" /> Prazo</dt><dd>
        {task.dueDate ? <time dateTime={task.dueDate + (validTaskTime(task.dueTime) ? 'T' + task.dueTime : '')} data-overdue={!finished && deadline?.isOverdue ? 'true' : undefined}>
          {finished ? taskDeadlineLabel(task) : deadline?.text || taskDeadlineLabel(task)}
        </time> : 'Sem prazo'}
      </dd></div>
    </dl>
    <div className="ng-task-card-status">
      <span data-state={task.status}><StageIcon size={15} aria-hidden="true" /> {finished ? 'Concluída' : stageLabels[task.status]}</span>
      {blocked && <span data-state="blocked"><AlertTriangle size={15} aria-hidden="true" /> Bloqueada</span>}
      {task.status === 'doing' && task.feedback && <span data-state="feedback"><Pencil size={14} aria-hidden="true" /> Ajustes solicitados</span>}
    </div>
  </>;
}

function TaskCardDetails({ task, blocked, students, tasks, criteriaEnabled, taskStore, tagObj, duration }) {
  const evidenceUrl = /^https?:\/\//i.test(task.evidenceUrl) ? task.evidenceUrl : '';
  const evidence = <>
    {task.evidence && <p className="mt-2 whitespace-pre-wrap break-words">{task.evidence}</p>}
    {evidenceUrl && <a href={evidenceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block text-cyan-200 underline">Abrir evidência</a>}
  </>;
  const blockNotice = blocked && <div className="rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-xs text-amber-100">
    <p className="font-bold">Avanço bloqueado</p><p className="mt-1 whitespace-pre-wrap break-words">{task.block.reason}</p>
    {task.block.helpFromId && <p className="mt-2">Apoio: {students.find((student) => student.id === task.block.helpFromId)?.name || 'Integrante da equipe'}</p>}
    {task.block.dependencyId && <p className="mt-1">Depende de: {tasks.find((item) => item.id === task.block.dependencyId)?.text || 'Tarefa anterior'}</p>}
  </div>;
  const blockHistory = task.blockHistory?.length > 0 && <details className={criteriaEnabled ? '' : 'text-[10px] text-slate-400'}><summary className="cursor-pointer">Histórico de impedimentos</summary>
    {task.blockHistory.slice().reverse().map((entry, index) => <p key={index} className="mt-1">{entry.action === 'blocked' ? 'Bloqueada' : 'Liberada'} por {entry.actor} · {new Date(entry.date).toLocaleString('pt-BR')} · {entry.reason}</p>)}
  </details>;
  const reviewHistory = task.history?.length > 0 && <details className={criteriaEnabled ? '' : 'mt-2 text-[10px] text-slate-400'}><summary className="cursor-pointer">Histórico da revisão</summary>
    {task.history.slice().reverse().map((entry, index) => <p key={index} className="mt-1">{entry.actor} · {entry.to === 'done' ? 'Feito' : entry.to === 'doing' ? 'Fazendo' : stageLabels[entry.to]} · {new Date(entry.date).toLocaleString('pt-BR')}{entry.feedback ? ` · ${entry.feedback}` : ''}</p>)}
  </details>;
  const reward = <TaskGearReward key={`${task.id}:${task.gearReward || 0}:${task.gearRewardPaidAt || ''}`} task={task} store={taskStore} />;

  if (!criteriaEnabled) return <>
    {reward}
    {blockNotice}
    {blockHistory}
    {task.createdBy && <p className="mt-2 text-[10px] text-slate-500">Criada por {task.createdBy}</p>}
    {task.estimatedMinutes > 0 && <p className="mt-1 text-xs text-cyan-200">Esforço estimado total: {task.estimatedMinutes} min</p>}
    {task.completionCriteria && <p className="mt-2 text-sm text-cyan-100"><strong>Critério de conclusão:</strong> {task.completionCriteria}</p>}
    {task.evidence && <details className="mt-2 rounded-xl border border-white/10 p-2 text-xs text-slate-300"><summary className="cursor-pointer font-bold">Resultado e evidências</summary>{evidence}</details>}
    {task.feedback && <p className="mt-2 rounded-xl bg-amber-300/10 p-2 text-xs text-amber-100">Ajustes solicitados: {task.feedback}</p>}
    {reviewHistory}
  </>;

  return <>
    {blockNotice}
    <div><strong>Critério de conclusão</strong><p>{task.completionCriteria || 'Sem critério registrado.'}</p></div>
    {(task.evidence || evidenceUrl) && <div><strong>Resultado e evidências</strong>{evidence}</div>}
    {task.feedback && <div className="rounded-xl bg-amber-300/10 p-2 text-xs text-amber-100"><strong>Ajustes solicitados</strong><p>{task.feedback}</p></div>}
    {blockHistory}
    {reviewHistory}
    {reward}
    {task.createdBy && <p>Criada por {task.createdBy}</p>}
    {task.estimatedMinutes > 0 && <p>Esforço estimado total: {task.estimatedMinutes} min</p>}
    {duration && <p>Tempo total: {duration}</p>}
    {task.tag !== 'geral' && <p>{tagObj.label}</p>}
    {task.priority !== 'normal' && taskPriorities[task.priority] && <p>Prioridade {taskPriorities[task.priority].toLowerCase()}</p>}
  </>;
}

export default function KanbanView({
  initialAttention = 'all', initialTaskId = '',
  user, seasonId = 'legacy', onSaveCapacity, initialShowWorkload = false, criteriaEnabled = false, taskStore,
  focusRequest = 0,
  onFocusRequestHandled,
  assignTaskToStudent,
  onOpenBlock,
  currentWeekData,
  db,
  handleAddTask,
  isAdmin,
  joinTask,
  leaveTask,
  localTodayObj,
  localTodayStart,
  localTodayStr,
  moveTask,
  removeTask,
  students: rawStudents,
  takeoverTask,
  tasks: rawTasks,
  viewAsStudent,
  parseLocalDateValue,
  getLocalYYYYMMDD
}) {
  const taskComposer = useRef(null);
  const board = useRef(null);
  const workloadTab = useRef(null);
  useEffect(() => { if (initialShowWorkload) workloadTab.current?.focus(); }, [initialShowWorkload]);
  useEffect(() => { if (focusRequest) { taskComposer.current?.focus(); onFocusRequestHandled?.(); } }, [focusRequest, onFocusRequestHandled]);

      const tasks = useMemo(() => normalizeKanbanTasks(rawTasks), [rawTasks]);
      const students = useMemo(() => (Array.isArray(rawStudents) ? rawStudents : []).filter((student) => student && typeof student.name === 'string'), [rawStudents]);
      const sortedStudents = useMemo(() => [...students].sort((left, right) => left.name.localeCompare(right.name)), [students]);
      const [searchTerm, setSearchTerm] = useState("");
      const [onlyBlocked, setOnlyBlocked] = useState(false);
      const [attention, setAttention] = useState(initialAttention);
      const [selectedTaskId, setSelectedTaskId] = useState(initialTaskId);
      const linkedTaskAvailable = attention === 'linked' && tasks.some((task) => task.id === selectedTaskId);
      useEffect(() => {
          if (!criteriaEnabled || !linkedTaskAvailable) return;
          const frame = requestAnimationFrame(() => {
              const card = board.current?.querySelector(`[data-task-id="${CSS.escape(selectedTaskId)}"]`);
              if (!card) return;
              card.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
              card.querySelector('summary')?.focus({ preventScroll: true });
          });
          return () => cancelAnimationFrame(frame);
      }, [criteriaEnabled, linkedTaskAvailable, selectedTaskId]);
      const deferredSearchTerm = useDeferredValue(searchTerm);
      const normalizedSearchTerm = deferredSearchTerm.trim().toLowerCase();
      const kanbanLayout = 'swimlanes';
      const activeTagFilter = 'all';
      const activeOwnerFilter = 'all';
      const focusFilter = 'all';
      const [showAllTodo, setShowAllTodo] = useState(false);
      const [showAllDoing, setShowAllDoing] = useState(false);
      const [showAllReview, setShowAllReview] = useState(false);
      const [showAllDone, setShowAllDone] = useState(false);
      const [editingTaskId, setEditingTaskId] = useState(null);
      const [showWorkload, setShowWorkload] = useState(initialShowWorkload);
      const [creationState, setCreationState] = useState({ saving: false, error: '' });
      const [draggedOverCol, setDraggedOverCol] = useState(null);
      const [kanbanTaskDraft, setKanbanTaskDraft] = useState(() =>
          buildInitialKanbanTaskDraft(isAdmin ? null : viewAsStudent?.station, localTodayStr)
      );

      const defaultTag = isAdmin ? 'geral' : resolveTaskTagFromStation(viewAsStudent?.station);
      const [draftTagSource, setDraftTagSource] = useState(defaultTag);
      // The student's station can arrive after the saved login. Adjust only an empty draft.
      if (draftTagSource !== defaultTag) {
          setDraftTagSource(defaultTag);
          if (!kanbanTaskDraft.text.trim()) setKanbanTaskDraft({ ...kanbanTaskDraft, tag: defaultTag });
      }

      const updateKanbanTaskDraft = (field, value) => {
          setKanbanTaskDraft((prev) => ({ ...prev, [field]: value }));
      };

      const stopKanbanInputKeyDown = (event) => {
          event.stopPropagation();
      };

      const handleAddTaskSubmit = async (event, options) => {
          event.preventDefault();
          if (creationState.saving) return false;
          if (criteriaEnabled && !kanbanTaskDraft.completionCriteria.trim()) {
              setCreationState({ saving: false, error: 'Informe como a equipe vai conferir a conclusão da tarefa.' });
              return false;
          }
          if (!kanbanTaskDraft.text.trim()) {
              if (criteriaEnabled) setCreationState({ saving: false, error: 'Informe o objetivo da tarefa.' });
              return false;
          }
          setCreationState({ saving: true, error: '' });
          try {
              const created = await handleAddTask(kanbanTaskDraft, options);
              if (created) setKanbanTaskDraft(buildInitialKanbanTaskDraft(isAdmin ? null : viewAsStudent?.station, localTodayStr));
              setCreationState({ saving: false, error: '' });
              return created === true;
          } catch {
              setCreationState({ saving: false, error: 'Não foi possível criar a tarefa. Confira a conexão e tente novamente.' });
              return false;
          }
      };

      const openStage = (id) => {
          const container = board.current;
          const column = container?.querySelector(`[data-kanban-stage="${id}"]`);
          if (!column) return;
          container.scrollLeft += column.getBoundingClientRect().left - container.getBoundingClientRect().left;
          column.querySelector('h3')?.focus({ preventScroll: true });
      };

      const handleDragStart = (e, taskId) => {
          e.dataTransfer.setData("taskId", taskId);
          e.target.style.opacity = "0.5";
      };

      const handleDragEnd = (e) => {
          e.target.style.opacity = "1";
      };

      const handleDragOver = (e, colId) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setDraggedOverCol(colId);
      };

      const handleDragLeave = () => {
          setDraggedOverCol(null);
      };

      const handleDrop = async (e, targetStatus) => {
          e.preventDefault();
          setDraggedOverCol(null);
          const taskId = e.dataTransfer.getData("taskId");
          if (taskId) {
              await moveTask(taskId, targetStatus);
          }
      };

      const KANBAN_TAGS = [
          { id: 'engenharia', label: STATION_KEYS.ENGINEERING, color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
          { id: 'inovacao', label: STATION_KEYS.INNOVATION, color: 'bg-pink-500/10 text-pink-400 border-pink-500/20' },
          { id: 'gestao', label: STATION_KEYS.MANAGEMENT, color: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
          { id: 'geral', label: 'Geral', color: 'bg-gray-500/10 text-gray-400 border-gray-500/20' }
      ];

      const priorityRank = { urgente: 4, alta: 3, normal: 2, baixa: 1 };

      const deadlineDay = criteriaEnabled ? teamDay(localTodayObj) : localTodayStr;
      const deadlineTime = criteriaEnabled ? teamTime(localTodayObj) : '';
      const deadlineStart = criteriaEnabled ? parseAgendaDate(deadlineDay) : localTodayStart;
      const isTaskOverdue = (task) => task.status !== 'done' && (!criteriaEnabled || task.status !== 'review')
          && taskDeadlinePassed(task, deadlineDay, deadlineTime);
      const getDeadlineStatus = (task) => {
          const { dueDate: date, dueTime } = task;
          if (!date) return null;
          const diffDays = getAgendaDayOffset(date, deadlineStart);
          if (!Number.isFinite(diffDays)) return null;
          
          const parts = date.split('-');
          const shortDate = parts.length === 3 ? `${parts[2]}/${parts[1]}` : date;
          const dateStr = shortDate + (validTaskTime(dueTime) ? ' às ' + dueTime : '');

          if (isTaskOverdue(task)) return { color: 'text-red-500', border: 'border-red-500', icon: <AlertTriangle size={12}/>, text: `Atrasado (${dateStr})`, isOverdue: true };
          if (criteriaEnabled && diffDays === 0) return { color: 'text-amber-200', border: 'border-amber-400', icon: <Timer size={12}/>, text: `Hoje (${dateStr})` };
          if (diffDays >= 0 && diffDays <= 2) return { color: 'text-yellow-500', border: 'border-yellow-500', icon: <Timer size={12}/>, text: `Prazo Curto (${dateStr})` };
          return { color: 'text-gray-500', border: 'border-white/5', icon: <Calendar size={12}/>, text: dateStr };
      };
      // Logica de calculo de tempo
      const getTaskDuration = (createdAt, completedAt) => {
          if (!createdAt || !completedAt) return null;
          const start = new Date(createdAt);
          const end = new Date(completedAt);
          const diffMs = end.getTime() - start.getTime();
          if (!Number.isFinite(diffMs)) return null;
          if (diffMs < 0) return '0 min';
          
          const diffMins = Math.floor(diffMs / 60000);
          if (diffMins < 60) return `${diffMins} min`;
          
          const diffHours = Math.floor(diffMins / 60);
          if (diffHours < 24) return `${diffHours}h ${diffMins % 60}m`;
          
          const diffDays = Math.floor(diffHours / 24);
          return `${diffDays}d ${diffHours % 24}h`;
      };

      const getTaskAgeLabel = (createdAt) => {
          if (!createdAt) return 'agora';

          const createdTime = new Date(createdAt).getTime();
          if (!Number.isFinite(createdTime)) return 'data não registrada';
          const diffMs = localTodayObj.getTime() - createdTime;
          const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

          if (diffMinutes < 60) return `${diffMinutes} min`;

          const diffHours = Math.floor(diffMinutes / 60);
          if (diffHours < 24) return `${diffHours}h`;

          const diffDays = Math.floor(diffHours / 24);
          return `${diffDays}d`;
      };

      const isTaskPriority = (task) => task.status !== 'done' && ['urgente', 'alta'].includes(task.priority);

      const getStageProgress = (status) => {
          if (status === 'todo') return 22;
          if (status === 'doing') return 56;
          if (status === 'review') return 82;
          if (status === 'done') return 100;
          return 0;
      };

      const sortOpenTasks = (a, b) => {
          const overdueDiff = Number(isTaskOverdue(b)) - Number(isTaskOverdue(a));
          if (overdueDiff !== 0) return overdueDiff;

          const priorityDiff = (priorityRank[b.priority] || 0) - (priorityRank[a.priority] || 0);
          if (priorityDiff !== 0) return priorityDiff;

          const aDue = a.dueDate ? (parseLocalDateValue(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
          const bDue = b.dueDate ? (parseLocalDateValue(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER) : Number.MAX_SAFE_INTEGER;
          if (aDue !== bDue) return aDue - bDue;
          const timeA = validTaskTime(a.dueTime) ? a.dueTime : '24:00';
          const timeB = validTaskTime(b.dueTime) ? b.dueTime : '24:00';
          if (timeA !== timeB) return timeA.localeCompare(timeB);

          return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      };

      // Keep element identity stable so typing and reward drafts survive board updates.
      const renderTaskCard = ({ t, showMoveRight, showMoveLeft, showDelete, cardIndex = 0, laneIndex = 0, columnIndex = 0 }) => {
          const status = getDeadlineStatus(t);
          const tagObj = KANBAN_TAGS.find(tag => tag.id === (t.tag || 'geral')) || KANBAN_TAGS[3];
          // So pisca se estiver atrasado e ainda nao foi concluida
          const isPulsing = !criteriaEnabled && status?.isOverdue && t.status !== 'done';
          const duration = t.status === 'done' ? getTaskDuration(t.createdAt, t.completedAt) : null;
          const ageLabel = getTaskAgeLabel(t.createdAt);
          const stageProgress = getStageProgress(t.status);
          const blocked = Boolean(t.block && !t.block.resolvedAt);
          const cardEntranceClass = isPulsing ? '' : 'animate-in fade-in slide-in-from-bottom-2';
          // Logica de exibicao de autores
          const authors = taskParticipants(t, students).map((person) => person.name);
          const isMultiAuthor = authors.length > 1;
          let displayAuthor = t.author || "Equipe";
          if (isMultiAuthor) {
              displayAuthor = `${authors[0]}, ${authors[1]}...`;
          }

          // Busca os dados completos dos autores para poder exibir a foto
          const authorStudents = authors.map(authorName => students.find(s => s.name === authorName)).filter(Boolean);
          // Renderiza os avatares dos responsaveis
          const renderAvatars = () => {
              if (authorStudents.length === 0) return <UserCircle size={12} className={isAdmin ? "text-blue-400 shrink-0" : "text-gray-400 shrink-0"} />;
              
              return (
                  <div className="flex -space-x-1.5 shrink-0 mr-1">
                      {authorStudents.map((s, idx) => (
                          s.avatarImage ? (
                              <img key={idx} src={s.avatarImage} alt={s.name} className="w-4 h-4 rounded-full object-cover border border-[#151520] relative z-10 hover:z-20 hover:scale-125 transition-transform" title={s.name} />
                          ) : (
                              <div key={idx} className="w-4 h-4 rounded-full bg-gray-800 border border-[#151520] flex items-center justify-center relative z-10 hover:z-20" title={s.name}>
                                  <span className="text-[6px] font-bold text-gray-300">{s.name.charAt(0)}</span>
                              </div>
                          )
                      ))}
                  </div>
              );
          };

          const entranceDelay = Math.min((columnIndex * 110) + (laneIndex * 70) + (cardIndex * 45), 420);
          const ownerOptions = isAdmin && <>
              <option value="" className="bg-zinc-900 text-gray-400">{criteriaEnabled && isMultiAuthor ? 'Escolher um responsável' : 'Equipe (Livre)'}</option>
              {sortedStudents.map((student) => <option key={student.id} value={student.name} className="bg-zinc-900 text-white">{student.name}</option>)}
          </>;
          const ownerValues = { value: authors.length === 1 ? authors[0] : '', onChange: (event) => assignTaskToStudent(t.id, event.target.value) };
          const details = <TaskCardDetails task={t} {...{ blocked, students, tasks, criteriaEnabled, taskStore, tagObj, duration }} />;

          return (
              <div 
                  key={t.id}
                  draggable
                  data-task-status={t.status}
                  data-task-id={t.id}
                  data-task-layout={criteriaEnabled ? 'season' : undefined}
                  onDragStart={(e) => handleDragStart(e, t.id)}
                  onDragEnd={handleDragEnd}
                  className={`bg-black/40 p-3 rounded-xl border flex flex-col gap-2 group cursor-grab active:cursor-grabbing ${cardEntranceClass} transition-[transform,box-shadow,border-color,background-color,opacity] duration-500 ease-out will-change-transform motion-reduce:animate-none motion-reduce:transition-none hover:shadow-[0_16px_32px_rgba(15,23,42,0.28)] ${status && t.status !== 'done' ? status.border : 'border-white/5'} ${isPulsing ? 'animate-pulse hover:animate-none shadow-[0_0_15px_rgba(239,68,68,0.15)]' : 'hover:border-white/20'}`}
                  style={cardEntranceClass ? { animationDelay: `${entranceDelay}ms`, animationFillMode: 'both' } : undefined}
              >
                  {criteriaEnabled ? <SeasonCardSummary task={t} deadline={status} {...{ authors, blocked }} /> : <div className="flex justify-between items-start gap-2">
                      <div className="flex flex-wrap gap-1.5">
                          {isAdmin ? (
                              <div className="relative flex items-center gap-1 bg-blue-500/10 hover:bg-blue-500/20 transition-colors px-2 py-0.5 rounded border border-blue-500/30 group focus-within:border-blue-500/50">
                                  {renderAvatars()}
                                  <select aria-label="Responsavel pela tarefa"
                                      {...ownerValues}
                                      className="text-[10px] font-bold uppercase bg-transparent border-none text-blue-100 focus:ring-0 outline-none appearance-none cursor-pointer pr-3"
                                      title={t.author || "Atribuir tarefa"}
                                  >
                                      {ownerOptions}
                                  </select>
                                  <ChevronDown size={10} className="text-blue-400 absolute right-1 pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity"/>
                                  {isMultiAuthor && <span className="text-[10px] text-blue-300 ml-1" title={t.author}>+{authors.length - 1}</span>}
                              </div>
                          ) : (
                              <span className="text-[10px] font-bold uppercase bg-white/10 px-2 py-0.5 rounded text-gray-300 flex items-center gap-1" title={t.author || "Equipe"}>
                                  {renderAvatars()} {displayAuthor}
                              </span>
                          )}
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border flex items-center gap-1 ${tagObj.color}`}>
                              <Tag size={8}/> {tagObj.label}
                          </span>
                          {t.priority === 'urgente' && <span className="text-[9px] bg-red-500/20 text-red-500 border border-red-500/30 px-1.5 py-0.5 rounded font-black uppercase flex items-center gap-1" title="Prioridade Urgente"><AlertTriangle size={8}/> Urgente</span>}
                          {t.priority === 'alta' && <span className="text-[9px] bg-orange-500/20 text-orange-500 border border-orange-500/30 px-1.5 py-0.5 rounded font-bold uppercase" title="Prioridade Alta">Alta</span>}
                          {t.priority === 'baixa' && <span className="text-[9px] bg-blue-500/10 text-blue-400 border border-blue-500/20 px-1.5 py-0.5 rounded font-bold uppercase" title="Prioridade Baixa">Baixa</span>}
                      </div>
                      {status && t.status !== 'done' && <span className={`text-[10px] font-bold flex items-center gap-1 whitespace-nowrap mt-0.5 ${status.color}`}>{status.icon} {status.text}</span>}
                      {duration && <span className="text-[10px] font-bold text-green-500 flex items-center gap-1 mt-0.5 bg-green-500/10 px-1.5 py-0.5 rounded border border-green-500/20" title="Tempo total levado"><Clock size={10}/> {duration}</span>}
                  </div>}
                  {editingTaskId === t.id ? (
                      <>{!criteriaEnabled && <p className="text-sm text-gray-200">{t.text}</p>}<TaskDetailsEditor key={t.id} task={t} db={db} store={taskStore} user={user} seasonId={seasonId} criteriaEnabled={criteriaEnabled} onClose={() => setEditingTaskId(null)} /></>
                  ) : criteriaEnabled ? (
                      <details className="ng-task-details" open={selectedTaskId === t.id || undefined}>
                          <summary><span>Detalhes da tarefa</span><ChevronDown size={16} aria-hidden="true" /></summary>
                          <div className="ng-task-details-body">
                              {details}
                              {isAdmin && <label className="ng-task-owner-select">Alterar responsável
                                  <select {...ownerValues}>{ownerOptions}</select>
                              </label>}
                          </div>
                      </details>
                  ) : (
                      <>
                          <p className="text-sm text-gray-200 leading-relaxed">{t.text}</p>
                          {details}
                          <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-500">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/5">
                                  <Clock size={10}/> criada ha {ageLabel}
                              </span>
                              {!t.dueDate && t.status !== 'done' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/5">
                                      <Calendar size={10}/> sem prazo
                                  </span>
                              )}
                              {authors.length > 1 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/5 border border-white/5">
                                      <Users size={10}/> {authors.length} pessoas
                                  </span>
                              )}
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden">
                              <div
                                  className={`h-full rounded-full transition-all duration-500 ${t.status === 'done' ? 'bg-green-500' : t.status === 'review' ? 'bg-purple-500' : t.status === 'doing' ? 'bg-blue-500' : 'bg-gray-500'}`}
                                  style={{ width: `${stageProgress}%` }}
                              ></div>
                          </div>
                      </>
                  )}
                  <div className={criteriaEnabled ? 'ng-task-card-actions' : 'flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity justify-between pt-2 border-t border-white/5 mt-1'}>
                      <div className="flex gap-1 flex-wrap">
                          {t.status !== 'done' && (isAdmin || authors.includes(viewAsStudent?.name)) && <button onClick={() => onOpenBlock(t)} className="rounded px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-300/10">{blocked ? 'Impedimento' : 'Bloquear'}</button>}
                          {isAdmin && (
                              <button disabled={Boolean(editingTaskId)} onClick={() => setEditingTaskId(t.id)} className="text-blue-400 hover:bg-blue-500/20 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors" title="Editar Tarefa">
                                  <Pencil size={14}/> Editar
                              </button>
                          )}
                          {viewAsStudent && !authors.includes(viewAsStudent.name) && t.status !== 'done' && (
                              <>
                                  <button onClick={() => joinTask(t.id)} className="text-green-500 hover:bg-green-500/20 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors" title="Participar junto na tarefa">
                                      <UserPlus size={14}/> Participar
                                  </button>
                                  <button onClick={() => takeoverTask(t.id)} className="text-orange-500 hover:bg-orange-500/20 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors" title="Assumir sozinho (Substituir atuais)">
                                      <UserCheck size={14}/> Assumir
                                  </button>
                              </>
                          )}
                          {viewAsStudent && authors.includes(viewAsStudent.name) && t.status !== 'done' && (
                              <button onClick={() => leaveTask(t.id)} className="text-red-500 hover:bg-red-500/20 px-2 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-colors" title="Sair desta tarefa">
                                  <UserX size={14}/> Sair
                              </button>
                          )}
                      </div>
                      <div className="flex gap-1 shrink-0">
                          {showMoveLeft && <button onClick={() => moveTask(t.id, showMoveLeft)} className="text-orange-500 hover:bg-orange-500/20 p-1.5 rounded" title={criteriaEnabled ? 'Devolver para ajustes' : 'Devolver tarefa (Incompleta)'}><ChevronLeft size={16}/></button>}
                          {showMoveRight && <button onClick={() => moveTask(t.id, showMoveRight)} className="text-blue-500 hover:bg-blue-500/20 p-1.5 rounded" title={criteriaEnabled ? advanceLabels[showMoveRight] : 'Avancar'}><ChevronRight size={16}/></button>}
                          {showDelete && <button onClick={() => removeTask(t.id)} className="text-red-500 hover:bg-red-500/20 p-1.5 rounded" title="Excluir"><Trash2 size={16}/></button>}
                      </div>
                  </div>
              </div>
          );
      };
      // Logica de filtro e ordenacao
      const filteredTasks = tasks.filter((task) => {
          const matchesSearch = !normalizedSearchTerm ||
              task.text.toLowerCase().includes(normalizedSearchTerm) ||
              (task.author && task.author.toLowerCase().includes(normalizedSearchTerm)) ||
              (task.tag && task.tag.toLowerCase().includes(normalizedSearchTerm));

          const matchesTag = activeTagFilter === 'all' || (task.tag || 'geral') === activeTagFilter;

          const authors = task.author ? task.author.split(',').map((author) => author.trim()) : [];
          const matchesOwner = activeOwnerFilter === 'all'
              || (activeOwnerFilter === 'unassigned' && authors.length === 0)
              || authors.includes(activeOwnerFilter);

          const matchesFocus = focusFilter === 'all'
              || (focusFilter === 'mine' && viewAsStudent?.name && authors.includes(viewAsStudent.name))
              || (focusFilter === 'priority' && isTaskPriority(task))
              || (focusFilter === 'overdue' && isTaskOverdue(task))
              || (focusFilter === 'unassigned' && authors.length === 0);

          return matchesSearch && matchesTag && matchesOwner && matchesFocus && (attention !== 'linked' || task.id === selectedTaskId) && taskMatchesAttention(task, attention, localTodayStr, viewAsStudent) && (!onlyBlocked || (task.block && !task.block.resolvedAt && task.status !== 'done'));
      });

      const todoTasks = filteredTasks.filter(t => t.status === 'todo')
          .sort(sortOpenTasks);
      const doingTasks = filteredTasks.filter(t => t.status === 'doing')
          .sort(sortOpenTasks);
      const reviewTasks = filteredTasks.filter(t => t.status === 'review')
          .sort(sortOpenTasks);
      
      // Ordena Feitos: Mais recentes primeiro
      const doneTasks = filteredTasks.filter(t => t.status === 'done')
          .sort((a, b) => new Date(b.completedAt || b.createdAt) - new Date(a.completedAt || a.createdAt));

      const hasActiveFilters = Boolean(normalizedSearchTerm || onlyBlocked);
      const linkedView = criteriaEnabled && linkedTaskAvailable && filteredTasks.length === 1;

      const displayedTodoTasks = (showAllTodo || hasActiveFilters) ? todoTasks : todoTasks.slice(0, 10);
      const displayedDoingTasks = (showAllDoing || hasActiveFilters) ? doingTasks : doingTasks.slice(0, 10);
      const displayedReviewTasks = (showAllReview || hasActiveFilters) ? reviewTasks : reviewTasks.slice(0, 10);
      const displayedDoneTasks = (showAllDone || hasActiveFilters) ? doneTasks : doneTasks.slice(0, 10);

      const activeTasksCount = filteredTasks.filter((task) => task.status !== 'done').length;
      const overdueFilteredCount = filteredTasks.filter((task) => isTaskOverdue(task)).length;
      const doneLast7Days = tasks.filter((task) => {
          if (task.status !== 'done' || !task.completedAt) return false;
          const completedTime = new Date(task.completedAt).getTime();
          const elapsed = localTodayObj.getTime() - completedTime;
          return elapsed >= 0 && elapsed <= (7 * 24 * 60 * 60 * 1000);
      }).length;

      const boardMessage = overdueFilteredCount > 0
          ? 'Hoje o foco deve ser limpar atrasos antes de puxar novas frentes.'
          : reviewTasks.length > 0
              ? 'Ha entregas aguardando validacao tecnica em Em Revisao.'
              : activeTasksCount === 0
                  ? 'Quadro limpo. Hora de criar a proxima meta da equipe.'
                  : 'Fluxo saudavel: mantenham as tarefas pequenas, claras e com dono definido.';

      const boardStats = [
          { label: 'Abertas', value: activeTasksCount, helper: 'tarefas ativas na visao atual', icon: <ListTodo size={16} />, tone: 'text-white border-white/10 bg-white/5' },
          { label: 'Atrasadas', value: overdueFilteredCount, helper: 'pedem acao imediata', icon: <AlertTriangle size={16} />, tone: 'text-red-400 border-red-500/20 bg-red-500/10' },
          { label: 'Em Revisao', value: reviewTasks.length, helper: 'esperando aprovacao', icon: <Target size={16} />, tone: 'text-purple-400 border-purple-500/20 bg-purple-500/10' },
          { label: 'Entregues 7d', value: doneLast7Days, helper: 'ritmo recente da equipe', icon: <CheckCircle size={16} />, tone: 'text-green-400 border-green-500/20 bg-green-500/10' }
      ];

      const defaultWeekStart = new Date(localTodayObj);
      defaultWeekStart.setDate(defaultWeekStart.getDate() - 6);
      const currentWeekStart = currentWeekData?.startDate || getLocalYYYYMMDD(defaultWeekStart);
      const currentWeekEnd = currentWeekData?.endDate || localTodayStr;
      const tasksThisWeek = tasks.filter((task) => {
          const referenceDate = task.dueDate || getLocalYYYYMMDD(new Date(task.createdAt || localTodayObj.getTime()));
          return referenceDate >= currentWeekStart && referenceDate <= currentWeekEnd;
      });

      const tacticalAlerts = [
          overdueFilteredCount > 0 && {
              title: `${overdueFilteredCount} tarefas atrasadas`,
              detail: 'Priorize o que ja passou do prazo antes de abrir novas frentes.',
              tone: 'border-red-500/20 bg-red-500/10 text-red-400',
              icon: <AlertTriangle size={16} />
          },
          reviewTasks.length > 0 && {
              title: `${reviewTasks.length} tarefas em revisao`,
              detail: 'Ha entregas esperando aprovacao tecnica para virar resultado.',
              tone: 'border-purple-500/20 bg-purple-500/10 text-purple-300',
              icon: <Search size={16} />
          },
          filteredTasks.filter((task) => !task.author && task.status !== 'done').length > 0 && {
              title: `${filteredTasks.filter((task) => !task.author && task.status !== 'done').length} tarefas sem dono`,
              detail: 'Distribuam responsabilidades para evitar tarefa esquecida.',
              tone: 'border-yellow-500/20 bg-yellow-500/10 text-yellow-300',
              icon: <Users size={16} />
          },
          doingTasks.length >= 6 && {
              title: 'Execucao muito espalhada',
              detail: 'Reduzam o WIP para acelerar entrega e aprovacao.',
              tone: 'border-orange-500/20 bg-orange-500/10 text-orange-300',
              icon: <Zap size={16} />
          }
      ].filter(Boolean).slice(0, 3);

      const studentTasksThisWeek = !isAdmin && viewAsStudent?.name
          ? tasksThisWeek
              .filter((task) => taskParticipants(task, students).some((person) => person.id ? person.id === viewAsStudent.id : person.name === viewAsStudent.name))
              .sort((a, b) => {
                  if (a.status === 'done' && b.status !== 'done') return 1;
                  if (a.status !== 'done' && b.status === 'done') return -1;
                  return sortOpenTasks(a, b);
              })
          : [];

      const studentTaskSummary = {
          total: studentTasksThisWeek.length,
          done: studentTasksThisWeek.filter((task) => task.status === 'done').length,
          review: studentTasksThisWeek.filter((task) => task.status === 'review').length,
          overdue: studentTasksThisWeek.filter((task) => isTaskOverdue(task)).length
      };

      const getColumnSignal = (columnId, total) => {
          if (columnId === 'todo' && total >= 10) return { label: 'Backlog alto', tone: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20' };
          if (columnId === 'doing' && total >= 6) return { label: 'WIP alto', tone: 'text-orange-400 bg-orange-500/10 border-orange-500/20' };
          if (columnId === 'review' && total >= 3) return { label: 'Aprovar', tone: 'text-purple-300 bg-purple-500/10 border-purple-500/20' };
          if (columnId === 'done' && total >= 6) return { label: 'Bom ritmo', tone: 'text-green-400 bg-green-500/10 border-green-500/20' };
          return null;
      };

      const buildLaneGroups = (taskList) => {
          if (activeTagFilter !== 'all') {
              const selectedTag = KANBAN_TAGS.find((tag) => tag.id === activeTagFilter) || KANBAN_TAGS[3];
              return [{ ...selectedTag, tasks: taskList, compact: false }];
          }

          if (kanbanLayout === 'compact') {
              return [{ id: 'all', label: 'Quadro compacto', color: 'bg-white/5 text-gray-300 border-white/10', tasks: taskList, compact: true }];
          }

          return KANBAN_TAGS.map((tag) => ({
              ...tag,
              tasks: taskList.filter((task) => (task.tag || 'geral') === tag.id),
              compact: false
          })).filter((lane) => lane.tasks.length > 0);
      };

      const columnConfigs = [
          {
              id: 'todo',
              title: 'A Fazer',
              subtitle: 'planejamento e prioridade',
              icon: <ListTodo size={16} />,
              total: todoTasks.length,
              tasks: displayedTodoTasks,
              showAll: showAllTodo,
              setShowAll: setShowAllTodo,
              moveLeft: null,
              moveRight: 'doing',
              accent: draggedOverCol === 'todo'
                  ? 'bg-[#1a1a2a] border-white/40 shadow-lg'
                  : 'bg-[#151520] border-white/10',
              heading: 'text-gray-300 border-white/5',
              moreTone: 'bg-white/5 hover:bg-white/10 text-gray-300 border-white/10',
              emptyText: 'Crie ou priorize a proxima entrega da equipe.'
          },
          {
              id: 'doing',
              title: 'Fazendo',
              subtitle: 'execucao em andamento',
              icon: <Timer size={16} />,
              total: doingTasks.length,
              tasks: displayedDoingTasks,
              showAll: showAllDoing,
              setShowAll: setShowAllDoing,
              moveLeft: null,
              moveRight: 'review',
              accent: draggedOverCol === 'doing'
                  ? 'bg-blue-500/10 border-blue-500/50 shadow-[0_0_15px_rgba(59,130,246,0.2)]'
                  : 'bg-blue-500/5 border-blue-500/20',
              heading: 'text-blue-400 border-blue-500/10',
              moreTone: 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border-blue-500/20',
              emptyText: 'Nenhuma tarefa em execucao agora.'
          },
          {
              id: 'review',
              title: 'Em Revisao',
              subtitle: 'validacao antes de concluir',
              icon: <Search size={16} />,
              total: reviewTasks.length,
              tasks: displayedReviewTasks,
              showAll: showAllReview,
              setShowAll: setShowAllReview,
              moveLeft: isAdmin ? 'doing' : null,
              moveRight: isAdmin ? 'done' : null,
              accent: draggedOverCol === 'review'
                  ? 'bg-purple-500/10 border-purple-500/50 shadow-[0_0_15px_rgba(168,85,247,0.2)]'
                  : 'bg-purple-500/5 border-purple-500/20',
              heading: 'text-purple-400 border-purple-500/10',
              moreTone: 'bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border-purple-500/20',
              emptyText: 'Quando uma entrega estiver pronta, ela aparece aqui.'
          },
          {
              id: 'done',
              title: 'Feito',
              subtitle: 'entregas aprovadas e registradas',
              icon: <CheckCircle size={16} />,
              total: doneTasks.length,
              tasks: displayedDoneTasks,
              showAll: showAllDone,
              setShowAll: setShowAllDone,
              moveLeft: null,
              moveRight: null,
              accent: draggedOverCol === 'done'
                  ? 'bg-green-500/10 border-green-500/50 shadow-[0_0_15px_rgba(34,197,94,0.2)]'
                  : 'bg-green-500/5 border-green-500/20',
              heading: 'text-green-500 border-green-500/10',
              moreTone: 'bg-green-500/10 hover:bg-green-500/20 text-green-500 border-green-500/20',
              emptyText: 'As entregas concluidas aparecerao aqui.'
          }
      ];

      return (
      <div className="animate-in fade-in duration-500 flex flex-col h-full">
          <div className="mb-6">
              <div className="self-start rounded-[28px] border border-white/10 bg-[#151520] p-6 shadow-2xl">
                  <div>
                      <p className="text-[10px] uppercase tracking-[0.22em] text-gray-500 font-bold">Quadro de tarefas</p>
                      <h2 className="text-2xl md:text-3xl font-black text-white mt-2 leading-tight">{criteriaEnabled ? 'Kanban da equipe' : 'Busca e leitura rapida do kanban'}</h2>
                      {criteriaEnabled && <button type="button" className="ng-button ng-button--primary mt-4" onClick={() => taskComposer.current?.focus()}>Nova tarefa</button>}
                      {isAdmin && <div className="mt-4"><button ref={workloadTab} type="button" aria-expanded={showWorkload} onClick={() => setShowWorkload((value) => !value)} className="ng-button min-h-11">{showWorkload ? "Recolher carga de trabalho" : "Ver carga de trabalho da equipe"}</button>{showWorkload && <div className="mt-4"><WorkloadPanel students={students} tasks={tasks} today={deadlineDay} time={deadlineTime} onSaveCapacity={onSaveCapacity} onOpenTask={(id) => { setAttention("linked"); setSelectedTaskId(id); setShowWorkload(false); }} /></div>}</div>}
                      <label className="mt-4 grid max-w-xs gap-2 text-sm text-slate-300">Mostrar tarefas<select aria-label="Filtrar tarefas por pendência" value={attention} onChange={(event) => setAttention(event.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#101520] p-2 text-white"><option value="all">Todas</option>{selectedTaskId && <option value="linked">Tarefa vinculada ao registro</option>}<option value="blocked">Bloqueadas</option><option value="urgent">Vencidas ou para hoje</option><option value="review">Aguardando revisão</option>{!isAdmin && <option value="mine">Minhas tarefas abertas</option>}</select></label>
                      <label className="mt-4 flex min-h-11 items-center gap-2 text-sm text-amber-100"><input type="checkbox" checked={onlyBlocked} onChange={(event) => setOnlyBlocked(event.target.checked)} />Somente bloqueadas ({tasks.filter((task) => task.block && !task.block.resolvedAt && task.status !== 'done').length})</label>
                      <p className="text-sm text-gray-300 mt-3 max-w-3xl">{boardMessage}</p>

                      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-6">
                          {boardStats.map((stat) => (
                              <div key={stat.label} className={`rounded-2xl border p-4 ${stat.tone}`}>
                                  <div className="flex items-center justify-between">
                                      <span className="text-[10px] uppercase tracking-[0.18em] font-bold text-gray-300">{stat.label}</span>
                                      <span>{stat.icon}</span>
                                  </div>
                                  <div className="text-2xl font-black text-white mt-3">{stat.value}</div>
                                  <p className="text-xs text-gray-300 mt-1">{stat.helper}</p>
                              </div>
                          ))}
                      </div>

                      <div className="mt-6 relative">
                          <Search size={18} className="absolute left-4 top-3.5 text-gray-500" />
                          <input
                              type="text"
                              placeholder="Buscar tarefas por nome, tag ou responsavel..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              onKeyDown={stopKanbanInputKeyDown}
                              className="w-full bg-black/30 border border-white/10 rounded-xl p-3 pl-12 pr-28 text-white focus:border-orange-500 outline-none transition-all"
                          />
                          {hasActiveFilters && (
                              <button
                                  type="button"
                                  onClick={() => { setSearchTerm(''); setAttention('all'); setOnlyBlocked(false); }}
                                  className="absolute right-3 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-white/10"
                              >
                                  <X size={12} /> Limpar
                              </button>
                          )}
                      </div>
                  </div>
              </div>
          </div>
          {tacticalAlerts.length > 0 && (
              <div className="grid lg:grid-cols-3 gap-4 mb-6">
                  {tacticalAlerts.map((alert) => (
                      <div key={alert.title} className={`rounded-2xl border p-4 ${alert.tone}`}>
                          <div className="flex items-center gap-2 text-sm font-bold">
                              {alert.icon} {alert.title}
                          </div>
                          <p className="text-xs text-gray-200 mt-2 leading-relaxed">{alert.detail}</p>
                      </div>
                  ))}
              </div>
          )}

          {!isAdmin && viewAsStudent && (
              <div className="mb-6 rounded-[28px] border border-white/10 bg-[#151520] p-6 shadow-2xl">
                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div>
                          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-blue-500/20 bg-blue-500/10 text-blue-400 text-[10px] font-bold uppercase tracking-[0.24em]">
                              <Target size={12} /> Minhas Entregas da Semana
                          </div>
                          <h3 className="text-2xl font-black text-white mt-3">Foco pessoal de {viewAsStudent.name}</h3>
                          <p className="text-sm text-gray-400 mt-1">Acompanhe suas tarefas da semana atual e saiba o que precisa andar primeiro.</p>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-center">
                              <p className="text-2xl font-black text-white">{studentTaskSummary.total}</p>
                              <p className="text-[10px] uppercase tracking-[0.16em] text-gray-500 mt-1">tarefas</p>
                          </div>
                          <div className="rounded-2xl border border-green-500/20 bg-green-500/10 p-4 text-center">
                              <p className="text-2xl font-black text-white">{studentTaskSummary.done}</p>
                              <p className="text-[10px] uppercase tracking-[0.16em] text-gray-500 mt-1">concluidas</p>
                          </div>
                          <div className="rounded-2xl border border-purple-500/20 bg-purple-500/10 p-4 text-center">
                              <p className="text-2xl font-black text-white">{studentTaskSummary.review}</p>
                              <p className="text-[10px] uppercase tracking-[0.16em] text-gray-500 mt-1">em revisao</p>
                          </div>
                          <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-center">
                              <p className="text-2xl font-black text-white">{studentTaskSummary.overdue}</p>
                              <p className="text-[10px] uppercase tracking-[0.16em] text-gray-500 mt-1">atrasadas</p>
                          </div>
                      </div>
                  </div>

                  <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-3 mt-6">
                      {studentTasksThisWeek.slice(0, 4).map((task) => {
                          const taskStatus = getDeadlineStatus(task);
                          return (
                              <div key={task.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
                                  <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] uppercase tracking-[0.16em] text-gray-500 font-bold">{task.tag || 'geral'}</span>
                                      <span className={`text-[10px] font-bold ${taskStatus?.color || 'text-gray-500'}`}>{taskStatus?.text || 'Sem prazo'}</span>
                                  </div>
                                  <p className="text-sm text-white font-bold mt-3 leading-relaxed">{task.text}</p>
                                  <div className="mt-3 text-[11px] text-gray-400">
                                      {task.status === 'done' ? 'Concluida' : task.status === 'review' ? 'Aguardando validacao' : task.status === 'doing' ? 'Em execucao' : 'A iniciar'}
                                  </div>
                              </div>
                          );
                      })}
                      {studentTasksThisWeek.length === 0 && (
                          <div className="md:col-span-2 xl:col-span-4 rounded-2xl border border-dashed border-white/10 bg-black/20 p-6 text-center">
                              <p className="text-sm font-bold text-white">Voce ainda nao tem entregas ligadas a esta semana.</p>
                              <p className="text-xs text-gray-500 mt-2">Use Tarefas para assumir uma tarefa e deixar seu plano visivel.</p>
                          </div>
                      )}
                  </div>
              </div>
          )}

          {criteriaEnabled && !linkedView && <nav className="smg-kanban-stages" aria-label="Etapas do Kanban">{columnConfigs.map((column) => (
              <button type="button" key={column.id} onClick={() => openStage(column.id)}>
                  <span>{stageLabels[column.id]}</span><span>{column.total}</span>
              </button>
          ))}</nav>}
          {linkedView ? <button type="button" className="ng-button ng-linked-task-back" onClick={() => {
              setAttention('all'); setSelectedTaskId(''); setSearchTerm(''); setOnlyBlocked(false);
              board.current?.focus({ preventScroll: true });
          }}><ChevronLeft size={16} aria-hidden="true" /> Ver quadro completo</button> : (
              <p className="ng-board-hint">{criteriaEnabled ? 'Escolha uma etapa ou deslize o quadro. Use as setas da tarefa para movê-la.' : 'Deslize o quadro para acompanhar as etapas. Use as setas de cada tarefa para mover pelo teclado.'}</p>
          )}
          <div ref={board} role="region" tabIndex={0} aria-label="Quadro de tarefas por etapa" data-linked-task={linkedView || undefined} className="ng-kanban-board flex overflow-x-auto snap-x md:grid md:grid-cols-4 gap-6 flex-1 min-h-[600px] pb-4 custom-scrollbar">
              {(linkedView ? columnConfigs.filter((column) => column.total > 0) : columnConfigs).map((column, columnIndex) => {
                  const columnSignal = getColumnSignal(column.id, column.total);
                  const laneGroups = buildLaneGroups(column.tasks);

                  return (
                      <div
                          key={column.id}
                          data-kanban-stage={column.id}
                          className={`shrink-0 w-[85vw] md:w-auto snap-center rounded-2xl p-4 flex flex-col border animate-in fade-in slide-in-from-bottom-4 transition-all duration-500 ease-out motion-reduce:animate-none motion-reduce:transition-none ${column.accent}`}
                          onDragOver={(e) => handleDragOver(e, column.id)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDrop(e, column.id)}
                          style={{ animationDelay: `${columnIndex * 90}ms`, animationFillMode: 'both' }}
                      >
                          <div className={`border-b pb-3 mb-4 ${column.heading}`}>
                              <div className="flex items-center justify-between gap-2">
                                  <h3 tabIndex={criteriaEnabled ? -1 : undefined} className="font-bold uppercase flex items-center gap-2">
                                      {column.icon} {column.title} ({column.total})
                                  </h3>
                                  {columnSignal && (
                                      <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full border ${columnSignal.tone}`}>
                                          {columnSignal.label}
                                      </span>
                                  )}
                              </div>
                              <p className="text-[11px] text-gray-500 mt-2">{column.subtitle}</p>
                          </div>

                          {column.id === 'todo' && (
                              <DraftForm kind="kanban-task" values={kanbanTaskDraft} onDiscard={() => setKanbanTaskDraft(buildInitialKanbanTaskDraft(isAdmin ? null : viewAsStudent?.station, localTodayStr))} onSubmit={handleAddTaskSubmit} onKeyDown={stopKanbanInputKeyDown} className="mb-4 space-y-2">
                                  {criteriaEnabled && <>
                                    {!kanbanTaskDraft.text && !kanbanTaskDraft.completionCriteria && <label className="block text-sm text-emerald-200">Modelo de treino
                                      <select defaultValue="" onChange={(event) => {
                                        const template = TRAINING_TASKS.find((item) => item.text === event.target.value);
                                        if (template) setKanbanTaskDraft((draft) => ({ ...draft, ...template }));
                                      }} className="mt-1 min-h-11 w-full rounded-lg border border-emerald-300/30 bg-slate-950 p-2 text-sm text-white">
                                        <option value="">Começar do zero</option>
                                        {TRAINING_TASKS.map((item) => <option key={item.text} value={item.text}>{item.text}</option>)}
                                      </select>
                                    </label>}
                                    <label className="block text-sm text-slate-300">Critério de conclusão<textarea name="completionCriteria" required rows={3} maxLength={320} value={kanbanTaskDraft.completionCriteria} onChange={(event) => updateKanbanTaskDraft('completionCriteria', event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white" /></label>
                                    <p className="text-xs text-emerald-200">+{TASK_XP} XP por participante na primeira aprovação.</p>
                                  </>}
                                  {criteriaEnabled && isAdmin && <label className="block text-sm text-slate-300">Responsável<select aria-label="Responsável" name="participantId" value={kanbanTaskDraft.participantId} required onChange={(event) => updateKanbanTaskDraft('participantId', event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white"><option value="">Selecione</option>{students.map((student) => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>}
                                  <fieldset disabled={creationState.saving} className="min-w-0 space-y-2">
                                  <label className="block text-xs text-slate-300">Esforço estimado total (minutos)<input name="estimatedMinutes" type="number" min="1" max="2400" value={kanbanTaskDraft.estimatedMinutes ?? ""} onChange={(event) => updateKanbanTaskDraft("estimatedMinutes", event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white" placeholder="Sem estimativa" /></label>
                                  {isAdmin && <label className="block text-[11px] font-bold text-amber-100">Gears por participante ao aprovar<input name="taskGearReward" aria-label="Gears da nova tarefa" type="number" min="0" max={GEAR_GRANT_MAX} step="1" value={kanbanTaskDraft.gearReward} onChange={(event) => updateKanbanTaskDraft('gearReward', event.target.value)} className="mt-1 w-full rounded-lg border border-amber-200/20 bg-black/30 p-2 text-sm text-white" /><span className="mt-1 block font-normal text-slate-400">0 = sem recompensa. Cada participante recebe o valor uma única vez.</span></label>}
                                  <input
                                      aria-label="Objetivo da tarefa"
                                      name="taskText"
                                      value={kanbanTaskDraft.text}
                                      onChange={(e) => updateKanbanTaskDraft('text', e.target.value)}
                                      onKeyDown={stopKanbanInputKeyDown}
                                      autoComplete="off"
                                      ref={taskComposer}
                                      placeholder="+ Nova Tarefa..."
                                      className="w-full bg-black/30 border border-white/10 rounded-lg p-3 text-sm text-white focus:border-orange-500 outline-none transition-all"
                                  />
                                  <div className="flex flex-col gap-2 md:flex-row">
                                      <select aria-label="Area da tarefa"
                                          name="taskTag"
                                          value={kanbanTaskDraft.tag}
                                          onChange={(e) => updateKanbanTaskDraft('tag', e.target.value)}
                                          onKeyDown={stopKanbanInputKeyDown}
                                          className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-xs text-gray-300 focus:border-orange-500 outline-none md:w-1/4"
                                      >
                                          <option value="engenharia">Engenharia</option>
                                          <option value="inovacao">Inovacao</option>
                                          <option value="gestao">Gestao</option>
                                          <option value="geral">Geral</option>
                                      </select>
                                      <select aria-label="Prioridade da tarefa"
                                          name="taskPriority"
                                          value={kanbanTaskDraft.priority}
                                          onChange={(e) => updateKanbanTaskDraft('priority', e.target.value)}
                                          onKeyDown={stopKanbanInputKeyDown}
                                          className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-xs text-gray-300 focus:border-orange-500 outline-none md:w-1/4"
                                          title="Prioridade"
                                      >
                                          <option value="normal">Normal</option>
                                          <option value="baixa">Baixa</option>
                                          <option value="alta">Alta</option>
                                          <option value="urgente">Urgente</option>
                                      </select>
                                      <input
                                          type="date"
                                          name="taskDate"
                                          aria-label="Data do prazo"
                                          value={kanbanTaskDraft.dueDate}
                                          onChange={(e) => updateKanbanTaskDraft('dueDate', e.target.value)}
                                          onKeyDown={stopKanbanInputKeyDown}
                                          min={isAdmin ? undefined : localTodayStr}
                                          className="w-full bg-black/30 border border-white/10 rounded-lg p-2 text-xs text-gray-300 focus:border-orange-500 outline-none md:w-1/4"
                                          title="Prazo"
                                      />
                                      {criteriaEnabled && <input aria-label="Horário limite (Brasília)" title="Horário limite (Brasília)" name="dueTime" type="time"
                                          value={kanbanTaskDraft.dueDate ? kanbanTaskDraft.dueTime : ''} disabled={!kanbanTaskDraft.dueDate}
                                          onChange={(event) => updateKanbanTaskDraft('dueTime', event.target.value)}
                                          onKeyDown={stopKanbanInputKeyDown}
                                          className="w-full rounded-lg border border-white/10 bg-black/30 p-2 text-xs text-gray-300 md:w-1/5" />}
                                      <button
                                          type="submit"
                                          disabled={creationState.saving || !kanbanTaskDraft.text.trim()}
                                          className="flex-1 bg-orange-600 hover:bg-orange-500 disabled:bg-orange-900/40 disabled:text-white/50 disabled:cursor-not-allowed text-white rounded-lg text-xs font-bold uppercase"
                                      >
                                          {creationState.saving ? 'Criando…' : 'Criar'}
                                      </button>
                                  </div>
                                  </fieldset>
                                  {creationState.error && <p role="alert" className="text-xs text-rose-200">{creationState.error}</p>}
                              </DraftForm>
                          )}

                          <div className="space-y-2 flex-1 overflow-y-auto custom-scrollbar pr-1">
                              {column.tasks.length === 0 && (
                                  <div className="border border-dashed border-white/10 rounded-2xl p-6 text-center bg-black/20">
                                      <p className="text-sm font-bold text-white">{hasActiveFilters ? 'Nada encontrado nessa coluna' : 'Coluna organizada'}</p>
                                      <p className="text-xs text-gray-500 mt-2">{hasActiveFilters ? 'Ajuste a busca para ampliar a visao do quadro.' : column.emptyText}</p>
                                  </div>
                              )}

                              {column.tasks.length > 0 && laneGroups.map((lane, laneIndex) => (
                                  <div
                                      key={`${column.id}-${lane.id}`}
                                      className={`${lane.compact ? '' : 'rounded-2xl border border-white/5 bg-black/20 p-3'} animate-in fade-in slide-in-from-bottom-2 transition-all duration-500 ease-out motion-reduce:animate-none motion-reduce:transition-none`}
                                      style={{ animationDelay: `${Math.min((columnIndex * 90) + (laneIndex * 70), 360)}ms`, animationFillMode: 'both' }}
                                  >
                                      {!lane.compact && (
                                          <div className="flex items-center justify-between gap-2 mb-3">
                                              <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] font-bold uppercase ${lane.color}`}>
                                                  <Tag size={8}/> {lane.label}
                                              </span>
                                              <span className="text-[10px] text-gray-500 font-bold">{lane.tasks.length} tarefa(s)</span>
                                          </div>
                                      )}

                                      <div className="space-y-2">
                                          {lane.tasks.map((task, taskIndex) => (
                                              renderTaskCard({
                                                  t: task,
                                                  showMoveLeft: column.moveLeft,
                                                  showMoveRight: column.moveRight,
                                                  showDelete: true,
                                                  cardIndex: taskIndex,
                                                  laneIndex,
                                                  columnIndex,
                                              })
                                          ))}
                                      </div>
                                  </div>
                              ))}

                              {!column.showAll && !hasActiveFilters && column.total > 10 && (
                                  <button onClick={() => column.setShowAll(true)} className={`w-full py-2 mt-2 border rounded-xl text-xs font-bold transition-colors ${column.moreTone}`}>
                                      Ver mais {column.total - 10} {column.id === 'done' ? 'antigas...' : 'tarefas...'}
                                  </button>
                              )}

                              {column.showAll && !hasActiveFilters && column.total > 10 && (
                                  <button onClick={() => column.setShowAll(false)} className="w-full py-2 mt-2 bg-black/40 hover:bg-white/5 text-gray-500 border border-white/5 rounded-xl text-xs font-bold transition-colors">
                                      Ocultar {column.id === 'done' ? 'antigas' : 'tarefas'}
                                  </button>
                              )}
                          </div>
                      </div>
                  );
              })}
          </div>
      </div>
      );
}
