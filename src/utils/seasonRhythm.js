import { recordDay } from './workspaceRecords.js';
import { taskParticipants } from './teamProcesses.js';
import { competitionUrl } from './competition.js';

export const RHYTHM_FRONTS = [
  { id: 'engenharia', title: 'Robô e construção', note: 'Montagem, garras e testes físicos.' },
  { id: 'programacao', title: 'Programação', note: 'Código, sensores e repetibilidade.' },
  { id: 'inovacao', title: 'Inovação', note: 'Pesquisa, protótipo e validação.' },
  { id: 'apresentacao', title: 'Apresentação', note: 'Ensaios, explicações e comunicação.' },
  { id: 'gestao', title: 'Organização', note: 'Materiais, agenda e responsabilidades.' },
  { id: 'geral', title: 'Outras tarefas', note: 'Atividades que ainda não têm uma frente específica.' },
];

export function taskHasRhythmEvidence(task) {
  return String(task?.evidence || '').trim().length >= 5 || Boolean(competitionUrl(task?.evidenceUrl));
}
export function seasonRhythm(tasks, { today, students = [] } = {}) {
  const rows = Array.isArray(tasks) ? tasks.filter(task => task && typeof task.id === 'string') : [];
  const fronts = RHYTHM_FRONTS.map(front => {
    const items = rows.filter(task => (RHYTHM_FRONTS.some(entry => entry.id === task.tag) ? task.tag : 'geral') === front.id);
    const complete = items.filter(task => task.status === 'done' && taskHasRhythmEvidence(task));
    const missing = items.filter(task => task.status === 'done' && !taskHasRhythmEvidence(task));
    const open = items.filter(task => task.status !== 'done');
    const overdue = open.filter(task => recordDay(task.dueDate) && recordDay(task.dueDate) < today);
    const blocked = open.filter(task => task.block && !task.block.resolvedAt);
    const unassigned = open.filter(task => taskParticipants(task, students).length === 0);
    const undated = open.filter(task => !recordDay(task.dueDate));
    const review = open.filter(task => task.status === 'review');
    const priority = [...new Map([...blocked, ...overdue, ...missing, ...unassigned, ...review, ...open].map(task => [task.id, task])).values()];
    return { ...front, items, complete, missing, overdue, blocked, unassigned, undated, review, priority,
      percentage: items.length ? Math.round(complete.length / items.length * 100) : null,
      tone: !items.length ? 'neutral' : blocked.length || overdue.length ? 'danger' : missing.length || open.length ? 'warning' : 'success' };
  });
  const count = key => fronts.reduce((n, f) => n + f[key].length, 0);
  return { fronts, count: rows.length, complete: count('complete'), missing: count('missing'), overdue: count('overdue'), blocked: count('blocked'), review: count('review'), unassigned: count('unassigned'), undated: count('undated') };
}
