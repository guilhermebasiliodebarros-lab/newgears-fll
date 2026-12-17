import { sameValue } from './recordConflicts.js';
import { ManagementError, managementText, showDay } from './seasonManagement.js';
import { safeXp, xpLedger } from './seasonXp.js';
import { assessmentKey, TRAINING_DECISIONS } from './trainingAssessment.js';

export const WEEKLY_REVIEW_ACTIONS = ['training-week-absent', 'training-week-release', 'training-week-grade'];
export const RUBRIC_LEVELS = {
  missing: { label: 'Não demonstrou', xp: 0 },
  below: { label: 'Abaixo do esperado', xp: 2 },
  expected: { label: 'Dentro do esperado', xp: 5 },
  above: { label: 'Acima do esperado', xp: 7 },
  exceeded: { label: 'Superou o esperado', xp: 10 },
};
export const RUBRIC_CRITERIA = [
  { id: 'research', label: 'Pesquisa e fontes', detail: 'Mostrou a fonte e explicou como conferiu a informação.' },
  { id: 'evidence', label: 'Evidências do treino', detail: 'Mostrou a evolução do trabalho com registros feitos durante o treino.' },
  { id: 'practice', label: 'Aplicação prática', detail: 'Relacionou a pesquisa ao que montou, programou ou testou.' },
  { id: 'explanation', label: 'Explicação com as próprias palavras', detail: 'Explicou o que fez e respondeu a uma pergunta sobre o trabalho.' },
];
export const RUBRIC_CHECKS = [
  { id: 'sourceOpened', label: 'Abriu a fonte original durante a revisão', xp: 2 },
  { id: 'demonstrated', label: 'Demonstrou um teste ou uma montagem na hora', xp: 2 },
];

export const weeklyReviewKey = assessmentKey;
export const weeklyReviewLabel = (review) => ({
  absent: 'Falta registrada',
  released: 'Reposição liberada',
  graded: TRAINING_DECISIONS[review?.grade?.decision] || 'Avaliada',
})[review?.status] || 'Aguardando revisão';

export function rubricBreakdown(ratings, checks) {
  return [
    ...RUBRIC_CRITERIA.map(({ id, label }) => ({
      id, label, level: RUBRIC_LEVELS[ratings[id]]?.label || '', xp: RUBRIC_LEVELS[ratings[id]]?.xp || 0,
    })),
    ...RUBRIC_CHECKS.map(({ id, label, xp }) => ({ id, label, level: '', xp: checks.includes(id) ? xp : 0 })),
  ];
}

export function rubricTotal(ratings, checks) {
  return rubricBreakdown(ratings, checks).reduce((sum, item) => sum + item.xp, 0);
}

export function rubricGrade(input) {
  if (!input.ratings || Object.keys(input.ratings).length !== RUBRIC_CRITERIA.length
      || !RUBRIC_CRITERIA.every(({ id }) => Object.hasOwn(RUBRIC_LEVELS, input.ratings[id]))) {
    throw new ManagementError('Marque um nível em cada critério da rubrica.');
  }
  if (!Array.isArray(input.checks) || input.checks.some((id) => !RUBRIC_CHECKS.some((check) => check.id === id))) {
    throw new ManagementError('Confira os itens marcados na avaliação.');
  }
  if (!Object.hasOwn(TRAINING_DECISIONS, input.decision)) throw new ManagementError('Escolha o resultado da revisão.');
  const ratings = Object.fromEntries(RUBRIC_CRITERIA.map(({ id }) => [id, input.ratings[id]]));
  const checks = RUBRIC_CHECKS.filter(({ id }) => input.checks.includes(id)).map(({ id }) => id);
  const feedback = managementText(input.feedback, 0, 500, 'Resuma a devolutiva em até 500 caracteres.');
  const question = managementText(input.question, 0, 240, 'Resuma a pergunta em até 240 caracteres.');
  return { ratings, checks, decision: input.decision, feedback, xp: rubricTotal(ratings, checks), ...(question && { question }) };
}

export function updateWeeklyReview(previous, input, { week, person, now, hasPresentation }) {
  const review = previous || { id: weeklyReviewKey(week, person.id), week, studentId: person.id, studentName: person.name || 'Aluno' };
  if (input.action === 'training-week-grade') {
    const grade = rubricGrade(input);
    if (review.status === 'graded') {
      if (!sameValue(review.grade, grade)) throw new ManagementError('Esta rubrica já foi finalizada. Confira o extrato de XP.', 409);
      return { review, changed: false };
    }
    if (review.status === 'absent') throw new ManagementError('Libere a reposição antes de finalizar a rubrica.', 409);
    if (!hasPresentation && review.status !== 'released') throw new ManagementError('Aguarde a entrega da avaliação ou libere a reposição.', 409);
    return { review: { ...review, status: 'graded', makeupStudentId: '', grade, gradedAt: now }, changed: true, award: true };
  }
  if (review.status === 'graded') throw new ManagementError('Esta avaliação já foi finalizada.', 409);
  if (input.action === 'training-week-absent') {
    if (review.status === 'absent') return { review, changed: false };
    return { review: { ...review, status: 'absent', makeupStudentId: person.id, absentAt: now }, changed: true };
  }
  if (input.action !== 'training-week-release') throw new ManagementError('Confira a ação da avaliação.');
  if (review.status === 'released') return { review, changed: false };
  if (review.status !== 'absent') throw new ManagementError('Registre a falta antes de liberar a reposição.', 409);
  return { review: { ...review, status: 'released', makeupStudentId: person.id, releasedAt: now }, changed: true };
}

export function trainingReviewXp(review, student, { seasonId, actor, now }) {
  const daily = Boolean(review.date);
  const period = review.date || review.week;
  const recordId = (daily ? 'training-day-review-' : 'training-review-')
    + encodeURIComponent(JSON.stringify([seasonId, period, review.studentId]));
  const amount = review.grade.xp;
  const entry = xpLedger(student, amount, {
    seasonId, studentId: review.studentId, actor, notifyStudent: true,
    source: daily ? 'training_day_review' : 'training_review',
    sourceLabel: daily ? 'Avaliação diária do treino' : 'Avaliação semanal do treino',
    reason: (daily ? 'Treino de ' : 'Rubrica da semana de ') + showDay(period),
    metadata: { referenceRecordId: review.id, rubric: rubricBreakdown(review.grade.ratings, review.grade.checks) },
  }, now);
  return { recordId, entry, xp: safeXp(safeXp(student.xp) + amount) };
}
