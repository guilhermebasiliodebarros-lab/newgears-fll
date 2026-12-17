import { sameValue } from './recordConflicts.js';
import { ManagementError, managementText, showDay } from './seasonManagement.js';
import { safeXp, xpLedger } from './seasonXp.js';
import { assessmentKey, TRAINING_ACTIVITY, TRAINING_DECISIONS } from './trainingAssessment.js';

export const WEEKLY_REVIEW_ACTIONS = ['training-week-absent', 'training-week-release', 'training-week-grade'];
export const RUBRIC_LEVELS = {
  missing: { label: 'Não demonstrou', xp: 0 },
  below: { label: 'Abaixo do esperado', xp: 2 },
  expected: { label: 'Dentro do esperado', xp: 5 },
  above: { label: 'Acima do esperado', xp: 7 },
  exceeded: { label: 'Superou o esperado', xp: 10 },
};
const explanation = { id: 'explanation', label: 'Explicação com as próprias palavras', detail: 'Explicou o que fez e respondeu a uma pergunta sobre o trabalho.' };
const weeklyCriteria = [
  { id: 'research', label: 'Pesquisa e fontes', detail: 'Mostrou a fonte e explicou como conferiu a informação.' },
  { id: 'evidence', label: 'Evidências do treino', detail: 'Apontou um registro e explicou o que ele mostra.' },
  { id: 'practice', label: 'Aplicação prática', detail: 'Explicou como o trabalho ajudou a chegar a uma conclusão ou decisão do projeto.' },
  explanation,
];
const weeklyChecks = [
  { id: 'sourceOpened', label: 'Abriu a fonte original durante a revisão', xp: 2 },
  { id: 'demonstrated', label: 'Demonstrou um teste ou uma montagem na hora', xp: 2 },
];

const dailyEvidence = {
  id: 'evidence', label: 'Registro e evidência',
  detail: 'Mostrou um registro do próprio trabalho e explicou o que ele documenta. No primeiro treino, um registro claro do ponto de partida vale como evidência.',
};
const dailyCriteria = {
  daily: [
    { id: 'research', label: 'Ponto de partida e objetivo', detail: 'Explicou de onde partiu e o que pretendia fazer ou descobrir.' },
    { id: 'practice', label: 'Resultado ou próximo passo', detail: 'Contou o que observou ou aprendeu e indicou um próximo passo.' },
  ],
  practical: [
    { id: 'research', label: 'Objetivo e mudança no robô', detail: 'Disse o que queria fazer e explicou uma montagem, mudança ou decisão da qual participou.' },
    { id: 'practice', label: 'Teste ou observação', detail: 'Explicou o que conferiu, o que aconteceu e como isso orienta o próximo teste ou a próxima montagem.' },
  ],
  research: [
    { id: 'research', label: 'Pergunta e fontes', detail: 'Apresentou a pergunta e explicou por que o artigo, material ou contato ajudava a investigá-la.' },
    { id: 'practice', label: 'Conclusão ou andamento da pesquisa', detail: 'Explicou uma descoberta ou o que aguarda do contato e indicou o próximo passo.' },
  ],
};
const dailyChecks = {
  practical: [
    { ...weeklyChecks[0], label: 'Mostrou o código, esquema ou registro do teste durante a revisão' },
    weeklyChecks[1],
  ],
  research: [
    { ...weeklyChecks[0], label: 'Abriu a fonte original ou mostrou o contato durante a revisão' },
    { ...weeklyChecks[1], label: 'Conferiu uma descoberta com outra fonte durante a revisão' },
  ],
};

export function dailyRubricFor(presentation) {
  return Object.hasOwn(TRAINING_ACTIVITY, presentation?.track) ? presentation.track : 'daily';
}

export function trainingRubric(variant) {
  if (!Object.hasOwn(dailyCriteria, variant)) return { criteria: weeklyCriteria, checks: weeklyChecks };
  const [objective, outcome] = dailyCriteria[variant];
  return { criteria: [objective, dailyEvidence, outcome, explanation], checks: dailyChecks[variant] || weeklyChecks };
}

export const weeklyReviewKey = assessmentKey;
export const weeklyReviewLabel = (review) => ({
  absent: 'Falta registrada',
  released: 'Reposição liberada',
  graded: TRAINING_DECISIONS[review?.grade?.decision] || 'Avaliada',
})[review?.status] || 'Aguardando revisão';

export function rubricBreakdown(ratings, checks, variant) {
  const rubric = trainingRubric(variant);
  return [
    ...rubric.criteria.map(({ id, label }) => ({
      id, label, level: RUBRIC_LEVELS[ratings[id]]?.label || '', xp: RUBRIC_LEVELS[ratings[id]]?.xp || 0,
    })),
    ...rubric.checks.map(({ id, label, xp }) => ({ id, label, level: '', xp: checks.includes(id) ? xp : 0 })),
  ];
}

export function rubricTotal(ratings, checks, variant) {
  return rubricBreakdown(ratings, checks, variant).reduce((sum, item) => sum + item.xp, 0);
}

export function rubricGrade(input, variant) {
  const rubric = trainingRubric(variant);
  if (!input.ratings || Object.keys(input.ratings).length !== rubric.criteria.length
      || !rubric.criteria.every(({ id }) => Object.hasOwn(RUBRIC_LEVELS, input.ratings[id]))) {
    throw new ManagementError('Marque um nível em cada critério da rubrica.');
  }
  if (!Array.isArray(input.checks) || input.checks.some((id) => !rubric.checks.some((check) => check.id === id))) {
    throw new ManagementError('Confira os itens marcados na avaliação.');
  }
  if (!Object.hasOwn(TRAINING_DECISIONS, input.decision)) throw new ManagementError('Escolha o resultado da revisão.');
  const ratings = Object.fromEntries(rubric.criteria.map(({ id }) => [id, input.ratings[id]]));
  const checks = rubric.checks.filter(({ id }) => input.checks.includes(id)).map(({ id }) => id);
  const feedback = managementText(input.feedback, 0, 500, 'Resuma a devolutiva em até 500 caracteres.');
  const question = managementText(input.question, 0, 240, 'Resuma a pergunta em até 240 caracteres.');
  return { ratings, checks, decision: input.decision, feedback, xp: rubricTotal(ratings, checks, variant), ...(question && { question }), ...(variant && { rubric: variant }) };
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
    metadata: { referenceRecordId: review.id, rubric: rubricBreakdown(review.grade.ratings, review.grade.checks, review.grade.rubric) },
  }, now);
  return { recordId, entry, xp: safeXp(safeXp(student.xp) + amount) };
}
