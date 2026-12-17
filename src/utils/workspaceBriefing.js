import { addCalendarDays } from './seasonManagement.js';
import { taskDeadlinePassed, validTaskTime } from './taskDeadlines.js';
import { isActiveStudent, taskParticipants, validDate } from './teamProcesses.js';
import { recordDay } from './workspaceRecords.js';

export const isExecutableTask = (task) => ['todo', 'doing'].includes(task.status) && (!task.block || Boolean(task.block.resolvedAt));

const chronologicalDeadline = ({ dueDate, dueTime }) => (recordDay(dueDate) || '9999-12-31') + ' ' + (validTaskTime(dueTime) ? dueTime : '24:00');
const byDeadline = (left, right) => chronologicalDeadline(left).localeCompare(chronologicalDeadline(right));
const priorityByName = { alta: 2, high: 2, urgente: 3, urgent: 3 };

export function briefingTasks(tasks, { student, technical, students = [], today, time }) {
  return (Array.isArray(tasks) ? tasks : []).filter((task) => task && task.status !== 'done' && (technical || (student?.id && taskParticipants(task, students).some((person) => person.id ? person.id === student.id : person.name === student.name))))
    .sort((left, right) => {
      const priority = (task) => (taskDeadlinePassed({ dueDate: recordDay(task.dueDate), dueTime: task.dueTime }, today, time) ? 8 : 0) + (task.block && !task.block.resolvedAt ? 4 : 0) + (Object.hasOwn(priorityByName, task.priority) ? priorityByName[task.priority] : 0);
      return priority(right) - priority(left) || byDeadline(left, right);
    });
}

export function briefingDeliveries(tasks, { students, today, time }) {
  const through = addCalendarDays(today, 6);
  const active = students.filter(isActiveStudent);
  const activeIds = new Set(active.map((student) => student.id).filter(Boolean));
  const activeNames = new Set(active.map((student) => student.name));
  const rows = tasks.filter((task) => task.status === 'todo' || task.status === 'doing').map((task) => {
    const dueDate = recordDay(task.dueDate);
    const owners = [...new Set(taskParticipants(task, students)
      .filter((person) => person.id ? activeIds.has(person.id) : activeNames.has(person.name))
      .map((person) => person.name))];
    const overdue = taskDeadlinePassed({ dueDate, dueTime: task.dueTime }, today, time);
    const reasons = [];
    if (overdue) reasons.push('overdue');
    if (!owners.length) reasons.push('owner');
    if (!validDate(dueDate)) reasons.push('date');
    if (typeof task.completionCriteria !== 'string' || !task.completionCriteria.trim()) reasons.push('criteria');
    return { task, dueDate, owners, overdue, reasons };
  }).sort((left, right) => byDeadline(left.task, right.task));

  return {
    through,
    atRisk: rows.filter((row) => row.reasons.length),
    upcoming: rows.filter((row) => validDate(row.dueDate) && row.dueDate >= today && row.dueDate <= through && !row.overdue),
  };
}

export function briefingEvents(events, today) {
  return (Array.isArray(events) ? events : []).filter((event) => event && recordDay(event.date) >= today && !['concluido', 'cancelado', 'done', 'cancelled'].includes(event.status))
    .sort((left, right) => `${recordDay(left.date)} ${left.time || ''}`.localeCompare(`${recordDay(right.date)} ${right.time || ''}`));
}
