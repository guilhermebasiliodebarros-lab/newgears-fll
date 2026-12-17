import assert from 'node:assert/strict';
import { briefingDeliveries, briefingEvents, briefingTasks, isExecutableTask } from '../src/utils/workspaceBriefing.js';

export function runWorkspaceBriefingTests() {
  const student = { id: 'a', name: 'Ana' };
  const students = [student, { id: 'b', name: 'Ana' }];
  const tasks = [
    { id: 'other', participants: [{ id: 'b', name: 'Ana' }], status: 'todo' },
    { id: 'later', participants: [{ id: 'a', name: 'Ana' }], status: 'doing', dueDate: '2026-11-04' },
    { id: 'overdue', participants: [{ id: 'a', name: 'Ana' }], status: 'todo', dueDate: '2026-10-20' },
    { id: 'done', participants: [{ id: 'a', name: 'Ana' }], status: 'done' },
    { id: 'legacy', author: 'Ana', status: 'review' },
  ];
  const original = structuredClone(tasks);
  const options = { student, students, today: '2026-10-30' };
  assert.deepEqual(briefingTasks(tasks, options).map((task) => task.id), ['overdue', 'later', 'legacy']);
  assert.equal(briefingTasks(tasks, { ...options, technical: true }).some((task) => task.id === 'other'), true);
  assert.deepEqual(briefingTasks(tasks, { today: options.today }), [], 'missing identity never shows other students as personal assignments');
  assert.deepEqual(tasks, original, 'sorting does not mutate the original collection');
  const assigned = { status: 'doing', author: 'Ana', completionCriteria: 'Mostrar o teste' };
  const planned = [
    { ...assigned, id: 'date-only', dueDate: '2026-10-30' },
    { ...assigned, id: 'up-next', dueDate: '2026-10-30', dueTime: '09:50' },
    { ...assigned, id: 'due-now', dueDate: '2026-10-30T00:00:00Z', dueTime: '09:15' },
    { ...assigned, id: 'ready-for-coach', dueDate: '2026-10-29', status: 'review' },
    { ...assigned, id: 'finished', dueDate: '2026-10-28', status: 'done' },
    { ...assigned, id: 'seven-days', dueDate: '2026-11-05' },
    { ...assigned, id: 'later', dueDate: '2026-11-06' },
    { id: 'incomplete', status: 'todo', participants: [{ id: 'inactive', name: 'Antigo integrante' }] },
  ];
  const plan = briefingDeliveries(planned, {
    ...options, time: '09:15', students: [...students, { id: 'inactive', name: 'Antigo integrante', status: 'inactive' }],
  });
  assert.equal(plan.through, '2026-11-05');
  assert.deepEqual(plan.upcoming.map(({ task }) => task.id), ['up-next', 'date-only', 'seven-days']);
  assert.deepEqual(plan.atRisk.map(({ task, reasons }) => [task.id, reasons]), [
    ['due-now', ['overdue']], ['incomplete', ['owner', 'date', 'criteria']],
  ]);
  assert.deepEqual(plan.upcoming[0].owners, ['Ana']);
  assert.equal(isExecutableTask({ status: 'doing', block: { reason: 'Falta peça' } }), false);
  assert.equal(isExecutableTask({ status: 'doing', block: { resolvedAt: '2026-10-30T11:00:00Z' } }), true);
  assert.deepEqual(briefingTasks([
    { ...assigned, id: 'normal', dueDate: '2026-10-31' },
    { ...assigned, id: 'urgent', dueDate: '2026-11-01', priority: 'urgente' },
  ], options).map((task) => task.id), ['urgent', 'normal']);

  const events = [
    { id: 'cancelled', date: '2026-10-30', status: 'cancelado' },
    { id: 'past', date: '2026-10-29' },
    { id: 'tomorrow', date: '2026-10-31', time: '08:00' },
    { id: 'afternoon', date: '2026-10-30', time: '14:00' },
    { id: 'morning', date: '2026-10-30', time: '08:00' },
    { id: 'invalid', date: 'invalid' },
  ];
  assert.deepEqual(briefingEvents(events, '2026-10-30').map((event) => event.id), ['morning', 'afternoon', 'tomorrow']);
}
