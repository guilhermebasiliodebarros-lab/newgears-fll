import { useState } from 'react';
import KanbanView from '../KanbanView';
import { DialogSurface } from '../../components/InterfacePrimitives';
import TaskBlockForm from '../../components/TaskBlockForm';
import TaskReviewForm from '../../components/TaskReviewForm';
import { GearShopContext } from '../../hooks/useGearShopContext';
import { saveWeeklyCapacity } from '../../services/taskEditing';
import { changeTaskStage, setTaskBlock, updateTaskPeople } from '../../services/taskWorkflow';
import { parseAgendaDate } from '../../utils/agenda';
import { parseEffortMinutes } from '../../utils/workload';
import { validateTaskGearReward } from '../../services/taskGearRewards';
import { normalizeTaskTime } from '../../utils/taskDeadlines';
import { DEMO_DAY, DEMO_SEASON, DEMO_WEEK, demoStorage } from './demoStore';
import { ActionButton } from './ManagementControls';

const dayString = (date) => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
const demoDate = (day, end) => { const value = parseAgendaDate(day); if (end) value?.setHours(23, 59, 59, 999); return value; };

export default function DemoKanban({ model, technical, student, save, store, selected, creating, onFocusHandled, initialShowWorkload, date = DEMO_DAY, now = new Date(DEMO_DAY + 'T12:10:00Z').getTime() }) {
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState('');
  const active = model.students.filter((person) => person.status !== 'inactive');
  const user = technical ? { uid: 'coach', name: 'Técnico de teste', type: 'admin' } : { uid: student.id, name: student.name, type: 'student', studentId: student.id };
  const seasonId = DEMO_SEASON.id;
  const context = { user, seasonId, draftScope: 'preview/' + model.scope + '/' + user.uid, draftStorage: demoStorage };
  const service = { store, seasonId, actor: user.name, actorId: user.uid, actorStudentId: user.studentId, isAdmin: technical };

  async function create(input, { draftId }) {
    const owner = technical ? active.find((person) => person.id === input.participantId) : student;
    if (!owner || !input.text.trim() || !input.completionCriteria.trim()) throw new Error('Preencha a tarefa, o responsável e o critério.');
    if (model.tasks.some((task) => task.id === draftId)) return true;
    const task = { ...input, text: input.text.trim(), id: draftId, seasonId, createdAt: DEMO_DAY + 'T10:15:00Z', createdBy: user.name, author: owner.name,
      participants: [{ id: owner.id, name: owner.name }], dueTime: normalizeTaskTime(input.dueDate, input.dueTime), status: 'todo', estimatedMinutes: parseEffortMinutes(input.estimatedMinutes), gearReward: technical ? validateTaskGearReward(Number(input.gearReward)) : 0 };
    save({ ...model, tasks: [...model.tasks, task] });
    return true;
  }
  function report(action) { setError(''); return action.catch((issue) => setError(issue.message)); }
  function people(id, mode, person) {
    return report(updateTaskPeople({ ...service, id, mode, students: active, person: person ? { id: person.id, name: person.name } : null }));
  }
  function stage(task, status, details) {
    return changeTaskStage({ ...service, id: task.id, status, expectedStatus: task.status, expectedGearReward: task.gearReward || 0, details });
  }
  function move(id, status) {
    const task = model.tasks.find((item) => item.id === id);
    if (!task || task.status === status) return;
    if (!technical && (task.status === 'review' || task.status === 'done' || status === 'done')) { setError('A revisão é feita pelo técnico.'); return; }
    if (status === 'review' || (task.status === 'review' && (status === 'doing' || task.gearReward > 0))) setDialog({ kind: 'stage', task, status });
    else return report(stage(task, status, {}));
  }
  return <GearShopContext.Provider value={context}><div className="smg-records">
    {error && <p className="smg-callout smg-text-warn" role="alert">{error}</p>}
    <KanbanView criteriaEnabled taskStore={store} user={user} seasonId={seasonId} isAdmin={technical} students={active} tasks={model.tasks} viewAsStudent={technical ? null : student}
      currentWeekData={{ ...DEMO_WEEK, startDate: '2027-02-15', endDate: '2027-02-19' }}
      initialTaskId={selected} initialShowWorkload={initialShowWorkload} initialAttention={selected ? 'linked' : 'all'} focusRequest={creating} onFocusRequestHandled={onFocusHandled}
      localTodayStr={date} localTodayStart={parseAgendaDate(date)} localTodayObj={new Date(now)} parseLocalDateValue={demoDate} getLocalYYYYMMDD={dayString}
      handleAddTask={create} moveTask={move} joinTask={(id) => people(id, 'join', student)} leaveTask={(id) => people(id, 'leave', student)}
      assignTaskToStudent={(id, name) => people(id, 'assign', active.find((person) => person.name === name))}
      takeoverTask={(id) => setDialog({ kind: 'takeover', id })} removeTask={(id) => setDialog({ kind: 'delete', id })}
      onSaveCapacity={(studentId, minutes, expected) => saveWeeklyCapacity({ store, user, studentId, minutes, expected })}
      onOpenBlock={(task) => setDialog({ kind: 'block', task })} />
    {dialog && <DialogSurface label="Ação na tarefa de teste" closeButton onClose={() => setDialog(null)}>
      {dialog.kind === 'stage' && <TaskReviewForm task={dialog.task} status={dialog.status} onSave={async (details) => { await stage(dialog.task, dialog.status, details); setDialog(null); }} />}
      {dialog.kind === 'block' && <TaskBlockForm task={dialog.task} tasks={model.tasks} students={active} onSave={async (details) => {
        await setTaskBlock({ ...service, ...details, id: dialog.task.id, expectedStatus: dialog.task.status, expectedBlockAt: dialog.task.block?.updatedAt || '' }); setDialog(null);
      }} />}
      {['delete', 'takeover'].includes(dialog.kind) && <div className="smg smg-panel"><h2>{dialog.kind === 'delete' ? 'Excluir a tarefa de teste?' : 'Assumir a tarefa no lugar dos responsáveis atuais?'}</h2>
        <div className="smg-actions"><ActionButton primary onClick={() => {
          if (dialog.kind === 'delete') save({ ...model, tasks: model.tasks.filter((row) => row.id !== dialog.id) });
          else people(dialog.id, 'takeover', student);
          setDialog(null);
        }}>Confirmar</ActionButton><ActionButton onClick={() => setDialog(null)}>Cancelar</ActionButton></div></div>}
    </DialogSurface>}
  </div></GearShopContext.Provider>;
}
