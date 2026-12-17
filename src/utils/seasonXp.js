import { isActiveStudent } from './teamProcesses.js';
import { studentLevel } from './studentMetrics.js';

export const TASK_XP = 20;

export function safeXp(value) {
  const xp = Number(value ?? 0);
  if (!Number.isSafeInteger(xp)) throw new Error('A pontuação precisa ser conferida antes de continuar.');
  return xp;
}

export function xpLedger(student, amount, options, now) {
  return {
    seasonId: options.seasonId, studentId: options.studentId, studentName: student.name || 'Aluno', amount,
    source: options.source, sourceLabel: options.sourceLabel || options.source,
    mode: options.mode || (amount < 0 ? 'correction' : 'reward'), reason: options.reason || '',
    notifyStudent: Boolean(options.notifyStudent), createdAt: now,
    createdBy: options.actor || options.user?.name || 'Técnico', referenceRecordId: '', ...options.metadata,
  };
}
export const XP_LEVELS = [
  { name: 'Novato', min: 0, max: 999, color: 'text-gray-400' },
  { name: 'Aprendiz', min: 1000, max: 2499, color: 'text-blue-400' },
  { name: 'Veterano', min: 2500, max: 4999, color: 'text-purple-400' },
  { name: 'Mestre', min: 5000, max: Infinity, color: 'text-yellow-400' },
];

export function xpProgress(value) {
  const xp = Number(value) || 0;
  const level = studentLevel(xp, XP_LEVELS);
  const next = XP_LEVELS[XP_LEVELS.indexOf(level) + 1];
  const percent = next ? Math.max(0, Math.floor((xp - level.min) * 100 / (next.min - level.min))) : 100;
  return { xp, level: level.name, next: next?.name, remaining: next ? next.min - xp : 0, percent };
}

// Only call this projection for the designated coach. Ties share the same position.
export function xpRanking(students) {
  const rows = students.filter(isActiveStudent)
    .map(({ id, name, xp }) => ({ id, name: String(name || 'Integrante sem nome'), xp: Number.isFinite(Number(xp)) ? Number(xp) : 0 }))
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name, 'pt-BR'));
  let place = 0;
  return rows.map((row, index) => {
    if (!index || rows[index - 1].xp !== row.xp) place = index + 1;
    return { ...row, place };
  });
}

export function xpStatement(entries, studentId, seasonId, technical) {
  return entries.filter((entry) => entry.studentId === studentId && entry.seasonId === seasonId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 30)
    .map(({ id, amount, source, sourceLabel, reason, createdAt, undoneAt, notifyStudent, rubric }) => ({
      id, amount, source, sourceLabel, createdAt, undone: Boolean(undoneAt),
      reason: technical || amount > 0 || notifyStudent ? reason || '' : '',
      ...(Array.isArray(rubric) && { rubric }),
    }));
}
