import { validDate } from './teamProcesses.js';
import { recordDay } from './workspaceRecords.js';
import { localDateOf } from './evolution.js';
import { addCalendarDays, teamDay } from './seasonManagement.js';
import { taskHasRhythmEvidence } from './seasonRhythm.js';
import { competitionReadiness } from './competition.js';

const firstWeekDay = (day) => addCalendarDays(day, -((new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7));
const finished = (task) => task.status === 'done' && taskHasRhythmEvidence(task);
const exactDay = (value) => { try { return localDateOf(value); } catch { return ''; } };

function confirmedTasks(tasks, seasonId, user, technical) {
  if (typeof seasonId !== 'string' || !seasonId) return [];
  const seen = new Set();
  return (Array.isArray(tasks) ? tasks : []).filter(task => {
    if (!task || typeof task.id !== 'string' || !task.id || seen.has(task.id)) return false;
    if (task.seasonId !== seasonId && !(seasonId === 'legacy' && !task.seasonId)) return false;
    // Defense in depth in addition to the student's scoped Firestore queries.
    if (!technical && user?.type === 'student' && !(task.createdById && task.createdById === user.uid || task.assigneeId && task.assigneeId === user.studentId || Array.isArray(task.participants) && task.participants.some(person => person?.id && person.id === user.studentId))) return false;
    seen.add(task.id); return true;
  }).map(task => ({ ...task, dueDate: recordDay(task.dueDate) }));
}

function summarize(list, today) {
  const done = list.filter(finished);
  const remaining = list.filter(task => !finished(task));
  return {
    count: list.length, done: done.length, remaining: remaining.length,
    overdue: remaining.filter(task => task.dueDate && task.dueDate < today).length,
    blocked: remaining.filter(task => task.status !== 'done' && task.block && !task.block.resolvedAt).length,
    missingEvidence: remaining.filter(task => !taskHasRhythmEvidence(task)).length,
    doneWithoutEvidence: remaining.filter(task => task.status === 'done').length,
    review: remaining.filter(task => task.status === 'review').length,
    percent: list.length ? Math.round(done.length / list.length * 100) : null,
  };
}

export function preparationTaskStatus(task, today) {
  if (finished(task)) return { label: 'Concluída com registro', tone: 'complete' };
  if (task.status === 'done') return { label: 'Concluída, falta evidência', tone: 'warning' };
  if (task.block && !task.block.resolvedAt) return { label: 'Precisa de apoio', tone: 'danger' };
  if (task.dueDate && task.dueDate < today) return { label: 'Prazo passou', tone: 'danger' };
  if (task.status === 'review') return { label: 'Aguardando revisão', tone: 'warning' };
  if (task.status === 'doing') return { label: 'Em andamento', tone: 'neutral' };
  return { label: 'A preparar', tone: 'neutral' };
}

function forecastFor(rows, today, currentWeek, eventDate) {
  const remaining = rows.filter(task => !finished(task)).length;
  if (!rows.length) return { status: 'empty', date: '', remaining, recentCompleted: 0 };
  if (!remaining) return { status: 'complete', date: '', remaining, recentCompleted: 0 };
  const start = addCalendarDays(currentWeek, -28);
  const end = addCalendarDays(currentWeek, -1);
  const dates = rows.filter(finished).map(task => exactDay(task.completedAt)).filter(day => validDate(day) && day >= start && day <= end);
  const uniqueWeeks = new Set(dates.map(firstWeekDay)).size;
  const common = { remaining, recentCompleted: dates.length, activeWeeks: uniqueWeeks, start, end };
  // Never turn a single burst of tasks, estimated hours, or a partial week into a promise.
  if (dates.length < 3 || uniqueWeeks < 2) return { ...common, status: 'insufficient', date: '' };
  const days = Math.ceil(remaining * 28 / dates.length);
  if (days > 366) return { ...common, status: 'beyond', date: '' };
  const date = addCalendarDays(today, days);
  return { ...common, status: 'estimated', date, days, perWeek: dates.length / 4, afterEvent: Boolean(eventDate && date > eventDate) };
}

/**
 * A read-only projection of the existing season's Kanban records. No new writes,
 * persisted records, external requests, discipline classifications or approvals.
 * Students never receive a team forecast; a coach needs confirmed server data.
 */
export function buildSeasonPreparation({ tasks = [], tasksReady = false, plan, seasonId, today = teamDay(), technical = false, user } = {}) {
  const day = validDate(today) ? today : teamDay();
  const eventDate = validDate(plan?.event?.date) ? plan.event.date : '';
  const currentWeek = firstWeekDay(day);
  const visible = !technical || tasksReady;
  const rows = visible ? confirmedTasks(tasks, seasonId, user, technical) : [];
  const criteria = plan?.criteria && plan?.pit ? competitionReadiness(plan) : null;
  const summary = visible ? summarize(rows, day) : null;
  const withoutDate = rows.filter(task => !task.dueDate);
  const grouped = new Map();
  const bucket = (start) => {
    if (!grouped.has(start)) grouped.set(start, []);
    return grouped.get(start);
  };
  rows.filter(task => task.dueDate).forEach(task => bucket(firstWeekDay(task.dueDate)).push(task));
  bucket(currentWeek);
  if (eventDate) bucket(firstWeekDay(eventDate));
  // Show empty upcoming weeks without manufacturing goals; bounded for malformed
  // or unusually long calendars. All actual task weeks still appear.
  const latest = [...grouped.keys()].sort().at(-1);
  for (let offset = 1; offset <= 52; offset += 1) {
    const start = addCalendarDays(currentWeek, offset * 7);
    if (start > latest) break;
    bucket(start);
  }
  const weeks = [...grouped].sort(([a], [b]) => a.localeCompare(b)).map(([start, items]) => {
    const end = addCalendarDays(start, 6);
    const list = [...items].sort((left, right) => left.dueDate.localeCompare(right.dueDate) || String(left.text || '').localeCompare(String(right.text || ''), 'pt-BR'));
    return { start, end, current: start === currentWeek, past: end < day, eventWeek: Boolean(eventDate && eventDate >= start && eventDate <= end),
      tasks: list, ...summarize(list, day) };
  });
  const afterEvent = visible && eventDate ? rows.filter(task => !finished(task) && task.dueDate > eventDate).length : null;
  return { today: day, eventDate, currentWeek, summary, weeks, withoutDate, afterEvent,
    criteria: criteria ? { total: criteria.total, pending: criteria.total - criteria.complete } : null,
    forecast: technical && tasksReady ? forecastFor(rows, day, currentWeek, eventDate) : null };
}
