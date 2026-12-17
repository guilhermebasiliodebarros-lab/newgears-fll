import { sameValue } from './recordConflicts.js';
import { addCalendarDays, ManagementError, PREVIOUS_TRAINING_REVIEW, teamDay, teamTime } from './seasonManagement.js';
import { buildRotationSchedule, isActiveStudent, resolvePlanningConfig, validDate } from './teamProcesses.js';
import { assessmentKey, onAssessmentDay } from './trainingAssessment.js';
import { rubricGrade } from './trainingReview.js';

export function dailyTrainingDates({ today, startDate, planning }) {
  if (!validDate(startDate) || today <= startDate) return [];
  const config = { ...resolvePlanningConfig(planning, []), startDate };
  return buildRotationSchedule([], config).flatMap(({ startDate: first }) =>
    Array.from({ length: 7 }, (_, offset) => addCalendarDays(first, offset))
      .filter((date) => date < today && config.trainingDays.includes(new Date(date + 'T12:00:00Z').getUTCDay())));
}

export function dailyReviewStudents(students, date) {
  return students.filter((student) => {
    if (!isActiveStudent(student)) return false;
    const joined = Math.max(...[student.joinedAt, student.reactivatedAt]
      .map((value) => Date.parse(value))
      .filter(Number.isFinite));
    return !Number.isFinite(joined) || teamDay(new Date(joined)) <= date;
  });
}

export function dailyReviewQueue({ students, dayReviews, today, startDate, planning }) {
  const completed = new Map(dayReviews.map(({ date, completedIds }) => [date, new Set(completedIds)]));
  return dailyTrainingDates({ today, startDate, planning }).map((date) => ({
    date,
    remaining: dailyReviewStudents(students, date).filter((person) => !completed.get(date)?.has(person.id)).length,
  }));
}

export function dailyReviewPhase(date, today, time) {
  if (date !== addCalendarDays(today, -1)) return 'pending';
  if (time < PREVIOUS_TRAINING_REVIEW.start) return 'upcoming';
  return time < PREVIOUS_TRAINING_REVIEW.end ? 'open' : 'pending';
}

export function validDailyReviewDate(date, today, startDate) {
  return validDate(date) && validDate(startDate) && date < today && date >= startDate;
}

export function assertDailyReviewDate(date, { today, startDate, planning, savedDay }) {
  if (!validDailyReviewDate(date, today, startDate)) {
    throw new ManagementError('Escolha um treino anterior desta temporada.');
  }
  const config = resolvePlanningConfig(planning, []);
  if (!savedDay && !onAssessmentDay(date, startDate, config)) {
    throw new ManagementError('A data escolhida não tem treino na escala da temporada.');
  }
}

export function finalizeDailyReview(savedDay, input, { student, date, today, now, rubric }) {
  const previous = savedDay?.reviews?.[student.id];
  const grade = rubricGrade(input, previous ? previous.grade.rubric : rubric);
  if (previous) {
    if (!sameValue(previous.grade, grade)) throw new ManagementError('A avaliação desse treino já foi finalizada.', 409);
    return { review: previous, changed: false };
  }
  if (!dailyReviewStudents([student], date).length) throw new ManagementError('Confira se o aluno fazia parte da equipe no dia avaliado.', 409);
  const phase = dailyReviewPhase(date, today, teamTime(now));
  if (phase === 'upcoming') throw new ManagementError('A avaliação de ontem abre às 09h30.', 409);
  const review = {
    id: assessmentKey(date, student.id), date, studentId: student.id, studentName: student.name || 'Aluno',
    grade, gradedAt: now, makeup: phase === 'pending',
  };
  const reviews = { ...savedDay?.reviews, [student.id]: review };
  return { review, day: { date, reviews, completedIds: Object.keys(reviews) }, changed: true };
}
