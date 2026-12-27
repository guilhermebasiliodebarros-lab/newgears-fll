import { validDate } from '../../src/utils/teamProcesses.js';
import { isManagementId, ManagementError } from '../../src/utils/seasonManagement.js';
import { assessmentKey, assessmentPeriod, recentAssessmentPeriod, onAssessmentDay, TRAINING_EVIDENCE_WINDOWS, updateTrainingAssessment } from '../../src/utils/trainingAssessment.js';

const recordPath = (root, date, id) => root + '/trainingAssessments/' + assessmentKey(date, id);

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
  if (technical) {
    const recent = recentAssessmentPeriod(today, profile.startDate);
    const [current, previous, consistencyRecords] = await Promise.all([
      scheduled ? store.assessments(root, today, today) : [],
      profile.startDate && period.dates.length ? store.assessments(root, period.dates[0], period.end) : [],
      recent.from <= recent.through ? store.assessments(root, recent.from, recent.through) : [],
    ]);
    return { ...response, current, consistencyRecords, previous: previous.filter((record) => record.presentation) };
  }

  const id = selectStudent(technical, user, target.get('studentId'));
  const [record, ...history] = await Promise.all([
    scheduled ? store.get(recordPath(root, today, id)) : null,
    ...(profile.startDate ? period.dates.map((day) => store.get(recordPath(root, day, id))) : []),
  ]);
  return { ...response, current: record ? [record] : [], previous: history.filter((item) => item?.presentation) };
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
