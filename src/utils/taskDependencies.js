import { normalizeKanbanTasks, recordDay } from './workspaceRecords.js';

const activeBlock = task => task.status !== 'done' && task.block && !task.block.resolvedAt;
const dependencyId = task => activeBlock(task) && task.block.dependencyId || '';
const validId = value => typeof value === 'string' && value.length > 0;
const overdue = (task, today) => Boolean(today && task.status !== 'done' && task.dueDate && task.dueDate < today);
const priority = { urgente: 4, alta: 3, normal: 2, baixa: 1 };

export function dependencyStatus(task, byId) {
  if (!activeBlock(task)) return 'open';
  const id = dependencyId(task);
  if (!id) return task.block.category === 'dependency' ? 'missing' : 'blocked';
  const prerequisite = byId.get(id);
  return !prerequisite ? 'missing' : prerequisite.status === 'done' ? 'release' : 'waiting';
}

/**
 * Follow only explicit and unresolved Kanban links. For every waiting task,
 * walk to its first actionable predecessor (not a guessed project schedule).
 * A completed dependency still requires a human to resolve its impediment.
 * Unknown or cross-season IDs and cycles are flagged, never asserted as a path.
 */
export function buildTaskDependencyMap(rawTasks = [], { seasonId, today = '' } = {}) {
  const byId = new Map();
  for (const task of normalizeKanbanTasks(rawTasks)) {
    if (!validId(task.id) || (task.seasonId && seasonId && task.seasonId !== seasonId) || byId.has(task.id)) continue;
    byId.set(task.id, task);
  }
  const day = recordDay(today);
  const compare = (a,b) => Number(overdue(b,day))-Number(overdue(a,day)) ||
    (priority[b.priority]||0)-(priority[a.priority]||0) ||
    (a.dueDate||'9999-99-99').localeCompare(b.dueDate||'9999-99-99') ||
    a.text.localeCompare(b.text,'pt-BR') || a.id.localeCompare(b.id);
  const waiting = [...byId.values()].filter(task => activeBlock(task) && (task.block.category === 'dependency' || dependencyId(task)));
  const ready = waiting.filter(task => dependencyStatus(task,byId)==='release').sort(compare);
  const incomplete = waiting.filter(task => dependencyStatus(task,byId)==='missing').sort(compare);
  const invalid = [];
  const groups = new Map();
  for (const task of waiting) {
    let current = task;
    let invalidPath = false;
    const visited = new Set();
    // Each active task has at most one current predecessor. A visited set makes
    // the projection safe even for malformed legacy or concurrently edited data.
    while (dependencyStatus(current,byId)==='waiting') {
      if (visited.has(current.id)) { invalidPath = true; break; }
      visited.add(current.id);
      current = byId.get(dependencyId(current));
    }
    if (invalidPath) { invalid.push(task); continue; }
    if (current.id === task.id) continue;
    const group = groups.get(current.id) || { task: current, status:dependencyStatus(current,byId), affected:[] };
    group.affected.push({ task, direct:dependencyId(task)===current.id, overdue:overdue(task,day), hops:visited.size });
    groups.set(current.id,group);
  }
  const bottlenecks = [...groups.values()].map(group => ({
    ...group, affected: group.affected.sort((a,b)=>Number(b.direct)-Number(a.direct)||compare(a.task,b.task)),
    overdue:overdue(group.task,day), overdueAffected:group.affected.filter(row=>row.overdue).length,
    directCount:group.affected.filter(row=>row.direct).length,
  })).sort((a,b)=>b.overdueAffected-a.overdueAffected||b.affected.length-a.affected.length||compare(a.task,b.task));
  return {
    bottlenecks, ready, incomplete, cycles:invalid.sort(compare),
    waitingCount:waiting.length, overdueCount:waiting.filter(task=>overdue(task,day)).length,
    otherBlockedCount:[...byId.values()].filter(task=>activeBlock(task) && !dependencyId(task) && task.block.category!=='dependency').length,
    completedPredecessor:task=>byId.get(dependencyId(task)),
  };
}
