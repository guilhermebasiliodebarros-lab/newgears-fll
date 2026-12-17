import { validDate } from '../../src/utils/teamProcesses.js';
import { isManagementId, ManagementError } from '../../src/utils/seasonManagement.js';
import { assessmentKey, assessmentPeriod, onAssessmentDay, TRAINING_EVIDENCE_WINDOWS, updateTrainingAssessment } from '../../src/utils/trainingAssessment.js';

import { dailyRubricFor, updateWeeklyReview, weeklyReviewKey, trainingReviewXp } from '../../src/utils/trainingReview.js';
import { assertDailyReviewDate, dailyReviewQueue, finalizeDailyReview, validDailyReviewDate } from '../../src/utils/dailyTrainingReview.js';

const recordPath = (root, date, id) => root + '/trainingAssessments/' + assessmentKey(date, id);
const reviewPath = (root, week, id) => root + '/trainingReviews/' + weeklyReviewKey(week, id);
const dailyPath = (root, date) => root + '/trainingReviewDays/' + date;

function selectStudent(technical, user, requested) {
  if (!technical && requested && requested !== user.studentId) throw new ManagementError('Esta avaliação pertence a outro aluno.', 403);
  const id = technical ? requested : user.studentId;
  if (!isManagementId(id)) throw new ManagementError('Selecione um aluno válido.');
  return id;
}

export async function readTrainingAssessment({ target, store, technical, user, today, now, profile, root, workspace }) {
  if (target.get('section') === 'training-photo') {
    const date = target.get('date');
    const block = target.get('block');
    const id = selectStudent(technical, user, target.get('studentId'));
    if (!validDate(date) || date > today || !TRAINING_EVIDENCE_WINDOWS.some((item) => item.id === block)) throw new ManagementError('Selecione uma evidência válida.');
    const asset = await store.get(recordPath(root, date, id) + '/photos/' + block);
    if (!asset) throw new ManagementError('A foto não foi encontrada.', 404);
    return { photo: asset.photo };
  }

  const period = assessmentPeriod(today, profile.startDate, target.get('week') || '');
  const scheduled = onAssessmentDay(today, profile.startDate, workspace?.planningConfig);
  const response = { today, now, scheduled, week: period.start, end: period.end };
  const historyEnabled = Boolean(profile.startDate && period.dates.length);
  if (technical) {
    const [current, previous, reviews, makeups] = await Promise.all([
      scheduled ? store.assessments(root, today, today) : [],
      historyEnabled ? store.assessments(root, period.dates[0], period.end) : [],
      historyEnabled ? store.weeklyReviews(root, { week: period.start }) : [],
      profile.startDate ? store.weeklyReviews(root) : [],
    ]);
    return { ...response, current, previous: previous.filter((record) => record.presentation), reviews, makeups };
  }

  const id = selectStudent(technical, user, target.get('studentId'));
  const [record, history, review, makeups] = await Promise.all([
    scheduled ? store.get(recordPath(root, today, id)) : null,
    historyEnabled ? Promise.all(period.dates.map((day) => store.get(recordPath(root, day, id)))) : [],
    historyEnabled ? store.get(reviewPath(root, period.start, id)) : null,
    profile.startDate ? store.weeklyReviews(root, { makeupStudentId: id }) : [],
  ]);
  return { ...response, current: record ? [record] : [], previous: history.filter((item) => item?.presentation), reviews: review ? [review] : [], makeups };
}

export async function saveTrainingAssessment(tx, context, input) {
  const { profile, workspace, root, user, technical, today, now } = context;
  const date = input.date;
  const id = selectStudent(technical, user, input.studentId);
  if (!validDate(profile.startDate)) throw new ManagementError('Defina a data de início do ciclo antes de registrar treinos.', 409);
  if (!validDate(date) || date < profile.startDate || date > today || (!technical && date !== today)) {
    throw new ManagementError('Confira a data do treino e atualize o painel.', 409);
  }
  const path = recordPath(root, date, id);
  const current = await tx.get(path);
  const { record, changed, photo } = updateTrainingAssessment(current, input, {
    date, today, now, technical, person: { id, name: user.name }, startDate: profile.startDate, planning: workspace.planningConfig,
  });
  if (changed) tx.set(path, record);
  if (photo) tx.set(path + '/photos/' + input.block, { photo });
  return { assessment: record };
}

export async function readDailyReview({ target, store, technical, user, today, profile, root, workspace }) {
  const planning = workspace?.planningConfig;
  if (target.get('section') === 'training-daily-queue') {
    if (!technical) throw new ManagementError('A fila de avaliações é exclusiva do técnico.', 403);
    if (!workspace || !validDate(profile.startDate) || today <= profile.startDate) return { days: [] };
    const [students, dayReviews] = await Promise.all([store.list('students'), store.dailyReviewDays(root)]);
    return { days: dailyReviewQueue({ students, dayReviews, today, startDate: profile.startDate, planning }) };
  }

  const date = target.get('date');
  if (!validDailyReviewDate(date, today, profile.startDate)) throw new ManagementError('Escolha um treino anterior desta temporada.');
  const id = technical ? '' : selectStudent(false, user, target.get('studentId'));
  const [day, records] = await Promise.all([
    store.get(dailyPath(root, date)),
    technical ? store.assessments(root, date, date) : [],
  ]);
  if (!technical) return { review: day?.reviews?.[id] || null };
  return { records, reviews: Object.values(day?.reviews || {}) };
}

async function recordReviewXp(tx, { profile, user, now }, review, student) {
  const { recordId, entry, xp } = trainingReviewXp(review, student, { seasonId: profile.seasonId, actor: user.name, now });
  const ledgerPath = 'xpRecords/' + recordId;
  if (await tx.get(ledgerPath)) throw new ManagementError('Esta avaliação já tem um lançamento de XP. Confira o extrato.', 409);
  if (entry.amount) tx.set('students/' + review.studentId, { xp }, true);
  tx.set(ledgerPath, entry);
}

export async function saveDailyReview(tx, context, input) {
  const { profile, root, user, technical, today, now, workspace } = context;
  const id = selectStudent(technical, user, input.studentId);
  const date = input.date;
  if (!validDailyReviewDate(date, today, profile.startDate)) throw new ManagementError('Escolha um treino anterior desta temporada.');
  const path = dailyPath(root, date);
  const [student, previous, assessment] = await Promise.all([tx.get('students/' + id), tx.get(path), tx.get(recordPath(root, date, id))]);
  if (!student || student.status === 'inactive') throw new ManagementError('Selecione um aluno ativo para a avaliação.', 409);
  assertDailyReviewDate(date, { today, startDate: profile.startDate, planning: workspace.planningConfig, savedDay: previous });
  const result = finalizeDailyReview(previous, input, { student: { ...student, id }, date, today, now, rubric: dailyRubricFor(assessment?.presentation) });
  if (result.changed) {
    await recordReviewXp(tx, context, result.review, student);
    tx.set(path, result.day);
  }
  return { review: result.review };
}

export async function saveWeeklyReview(tx, { profile, root, user, technical, today, now }, input) {
  const id = selectStudent(technical, user, input.studentId);
  if (!validDate(input.week)) throw new ManagementError('Informe a segunda-feira da semana avaliada.');
  const period = assessmentPeriod(today, profile.startDate, input.week);
  if (!period.dates.length) throw new ManagementError('Essa semana é anterior ao início do ciclo.');
  const path = reviewPath(root, period.start, id);
  const [student, previous] = await Promise.all([tx.get('students/' + id), tx.get(path)]);
  if (!student || student.status === 'inactive') throw new ManagementError('Selecione um aluno ativo para a revisão.', 409);
  const needsEvidence = input.action === 'training-week-grade' && !['graded', 'absent', 'released'].includes(previous?.status);
  const assessments = needsEvidence ? await Promise.all(period.dates.map((day) => tx.get(recordPath(root, day, id)))) : [];
  const result = updateWeeklyReview(previous, input, {
    week: period.start, person: { id, name: student.name }, now, hasPresentation: assessments.some((record) => record?.presentation),
  });
  if (result.award) await recordReviewXp(tx, { profile, user, now }, result.review, student);
  if (result.changed) tx.set(path, result.review);
  return { review: result.review };
}
