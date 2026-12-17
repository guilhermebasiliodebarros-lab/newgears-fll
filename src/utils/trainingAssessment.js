import { addCalendarDays, dailyContent, isManagementId, ManagementError, managementText, PREVIOUS_TRAINING_REVIEW, teamTime, TRAINING_PRESENTATION } from './seasonManagement.js';
import { buildRotationSchedule, validDate } from './teamProcesses.js';

export const TRAINING_EVIDENCE_WINDOWS = [
  { id: 'first', title: 'Primeiro registro', start: '07:15', end: '09:00' },
  { id: 'second', title: 'Segundo registro', start: PREVIOUS_TRAINING_REVIEW.end, end: '11:00' },
];
export const TRAINING_PHOTO_MAX = 180000;
export const TRAINING_STUDENT_ACTIONS = ['training-evidence', 'training-submit'];
export const TRAINING_COACH_ACTIONS = ['training-presented', 'training-review'];
export const TRAINING_ACTIVITY = { research: 'Pesquisa, leitura ou contato', practical: 'Montagem, programação ou teste' };
export const TRAINING_CONTACT_STATUSES = {
  sent: 'Mensagem enviada · aguardando retorno',
  answered: 'Resposta recebida',
  conversation: 'Conversa realizada',
};
export const TRAINING_DECISIONS = { validated: 'Validada', retry: 'Refazer e apresentar' };

const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay();
export const trainingTime = teamTime;
export const withinTrainingWindow = (time, { start, end }) => time >= start && time < end;
export const mondayOf = (date) => addCalendarDays(date, -((weekday(date) + 6) % 7));
export const assessmentKey = (date, studentId) => date + '__' + studentId;
export function onAssessmentDay(date, startDate, planning = {}) {
  if (!validDate(startDate) || date < startDate) return false;
  if (Array.isArray(planning.trainingDays) && !planning.trainingDays.includes(weekday(date))) return false;
  if (!Number.isInteger(planning.totalWeeks)) return true;
  return buildRotationSchedule([], { ...planning, startDate }).some((week) => date >= week.startDate && date <= week.endDate);
}

export function assessmentPeriod(today, startDate, firstDay = '') {
  const previous = addCalendarDays(mondayOf(today), -7);
  const start = firstDay || previous;
  if (!validDate(start) || start > previous || weekday(start) !== 1) throw new ManagementError('Selecione a segunda-feira de uma semana encerrada.');
  const end = addCalendarDays(start, 6);
  const dates = Array.from({ length: 7 }, (_, index) => addCalendarDays(start, index)).filter((day) => day >= startDate);
  return { start, end, dates };
}

function trainingPhoto(value) {
  if (typeof value !== 'string' || value.length > TRAINING_PHOTO_MAX) throw new ManagementError('Selecione uma foto do trabalho dentro do limite.');
  const base64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)?.[1];
  if (!base64 || base64.length < 12 || base64.length % 4 !== 0 || !base64.startsWith('/9j/')) {
    throw new ManagementError('A foto do trabalho precisa ser uma imagem válida.');
  }
  return value;
}

export function updateTrainingAssessment(record, input, { date, today, now, person, startDate, planning, technical }) {
  const current = record || { id: assessmentKey(date, person.id), date, studentId: person.id, studentName: person.name, evidence: {} };
  if (technical) {
    if (!current.presentation) throw new ManagementError('Aguarde o registro da avaliação do aluno.', 409);
    if (input.action === 'training-presented') {
      if (date !== today) throw new ManagementError('Registre a apresentação no dia do treino.');
      if (current.presentedAt) return { record: current, changed: false };
      return { record: { ...current, presentedAt: now }, changed: true };
    }
    if (date >= mondayOf(today)) throw new ManagementError('A revisão fica disponível na semana seguinte ao treino.', 409);
    if (!Object.hasOwn(TRAINING_DECISIONS, input.decision)) throw new ManagementError('Selecione o resultado da revisão.');
    const question = managementText(input.question, 8, 400, 'Registre a pergunta que fez ao aluno.');
    const explanation = managementText(input.explanation, 8, 500, 'Registre o que o aluno conseguiu explicar ou demonstrar.');
    return { record: { ...current, review: { question, explanation, decision: input.decision, at: now } }, changed: true };
  }

  if (!onAssessmentDay(today, startDate, planning)) throw new ManagementError('O registro está disponível nos dias de treino do ciclo.');
  if (!isManagementId(input.id)) throw new ManagementError('O registro não tem um identificador válido.');
  const time = trainingTime(now);
  if (input.action === 'training-evidence') {
    const block = TRAINING_EVIDENCE_WINDOWS.find((item) => item.id === input.block);
    if (!block) throw new ManagementError('Selecione um bloco de treino.');
    const previous = current.evidence[block.id];
    if (previous?.id === input.id) return { record: current, changed: false };
    if (previous) throw new ManagementError('Já há uma evidência registrada nesse bloco.', 409);
    if (!withinTrainingWindow(time, block)) throw new ManagementError('Registre a evidência durante o horário desse bloco de treino.', 409);
    if (!Object.hasOwn(TRAINING_ACTIVITY, input.activity)) throw new ManagementError('Escolha o tipo de atividade.');
    const text = managementText(input.text, 12, 500, 'Descreva o trabalho que estava fazendo e o resultado parcial.');
    const source = managementText(input.source, input.activity === 'research' ? 4 : 0, 500, 'Informe a fonte ou o contato da pesquisa.');
    const photo = trainingPhoto(input.photo);
    return { record: { ...current, evidence: { ...current.evidence, [block.id]: { id: input.id, activity: input.activity, text, source, at: now } } }, changed: true, photo };
  }

  if (current.presentation?.id === input.id) return { record: current, changed: false };
  if (current.presentation) throw new ManagementError('A avaliação de hoje já foi entregue.', 409);
  if (!withinTrainingWindow(time, TRAINING_PRESENTATION)) throw new ManagementError('Envie sua avaliação entre 11h e 11h20, no horário de Brasília.', 409);
  if (!TRAINING_EVIDENCE_WINDOWS.every(({ id }) => current.evidence[id])) throw new ManagementError('Registre a foto e o andamento nos dois blocos para enviar a avaliação.', 409);
  const summary = dailyContent('closing', input);
  if (input.track !== undefined) {
    if (!Object.hasOwn(TRAINING_ACTIVITY, input.track)) throw new ManagementError('Escolha a atividade principal da apresentação.');
    summary.track = input.track;
    summary.startingPoint = managementText(input.startingPoint, 3, 240, 'Registre o ponto de partida ou a pergunta da pesquisa.');
    if (input.track === 'research' && input.contactStatus) {
      if (!Object.hasOwn(TRAINING_CONTACT_STATUSES, input.contactStatus)) throw new ManagementError('Selecione a situação do contato.');
      const description = managementText(input.contactSummary, 3, 400, 'Descreva o que perguntou ou o que a pessoa respondeu.');
      summary.contact = { status: input.contactStatus, summary: description };
    }
  }
  return { record: { ...current, presentation: { ...summary, id: input.id, at: now } }, changed: true };
}
