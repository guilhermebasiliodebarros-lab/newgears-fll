import { addCalendarDays, isManagementId, ManagementError, managementText, TEAM_TIME_ZONE, TRAINING_PRESENTATION, TRAINING_SUBMISSION } from './seasonManagement.js';
import { sessionEntries, buildRotationSchedule, validDate } from './teamProcesses.js';

export const TRAINING_EVIDENCE_WINDOWS = [
  { id: 'first', title: '1. Início e objetivo', start: '07:15', end: '09:00', prompt: 'Qual é a missão combinada e qual foi sua contribuição inicial? Mostre seu ponto de partida, esboço, código, pesquisa anotada ou montagem.' },
  { id: 'second', title: '2. Desenvolvimento e teste', start: '09:30', end: '10:40', prompt: 'Mostre o que mudou, foi testado ou comparado. Registre uma descoberta, uma medida ou uma tentativa que não deu certo.' },
  { id: 'result', title: '3. Resultado e comprovação', start: '10:40', end: '11:00', prompt: 'Mostre o resultado real do treino: versão do robô ou garra com nome, código, protótipo, dados de teste ou material de pesquisa produzido. Se não concluiu, mostre o estado atual e o impedimento.' },
];
export const TRAINING_ORAL_QUESTIONS = [
  'Qual foi a missão de hoje e o que você fez pessoalmente?',
  'Como você executou a atividade? Mostre as três evidências e explique o que mudou entre elas.',
  'Que resultado ou descoberta você obteve? Qual teste, comparação ou fonte comprova isso?',
  'O que funcionou, o que precisa melhorar e qual será seu próximo passo?',
];
export const TRAINING_POLICY = 'Duas semanas de treino consecutivas com pendências de entrega ou demonstração geram um alerta e conversa de acompanhamento. Três semanas consecutivas podem levar à revisão da permanência na equipe, após análise individual do técnico, oportunidade de recuperação e consideração de faltas justificadas. Não há desligamento automático.';
export const TRAINING_PHOTO_MAX = 180000;
export const TRAINING_STUDENT_ACTIONS = ['training-evidence', 'training-submit'];
export const TRAINING_COACH_ACTIONS = ['training-presented', 'training-review'];
export const TRAINING_ACTIVITY = { research: 'Pesquisa', practical: 'Montagem, programação ou teste' };
export const TRAINING_DECISIONS = { validated: 'Validada', retry: 'Refazer e apresentar' };

const clock = new Intl.DateTimeFormat('pt-BR', { timeZone: TEAM_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay();
export const trainingTime = (instant) => clock.format(new Date(instant));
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

export function recentAssessmentPeriod(today, startDate) {
  const through = addCalendarDays(mondayOf(today), -1);
  const from = addCalendarDays(mondayOf(today), -21);
  return { from: validDate(startDate) && startDate > from ? startDate : from, through };
}

// Count only completed weeks with attendance explicitly recorded as present/late.
// A submitted report awaiting coach evaluation is not a student failure.
export function trainingConsistency({ studentId, sessions = [], records = [], today, startDate }) {
  if (!validDate(today) || !validDate(startDate)) return { weeks: [], streak: 0 };
  const { from, through } = recentAssessmentPeriod(today, startDate);
  const byDate = new Map(records.filter(item => item.studentId === studentId).map(item => [item.date, item]));
  const attended = new Set(sessions.filter(session => validDate(session.date) && session.date >= from && session.date <= through &&
    ['present', 'late'].includes(sessionEntries(session)[studentId]?.status)).map(session => session.date));
  const grouped = new Map();
  for (const date of [...attended].sort()) {
    const week = mondayOf(date);
    const item = byDate.get(date);
    const days = grouped.get(week) || [];
    days.push({ date, pending: !item?.presentation || item.review?.decision === 'retry' });
    grouped.set(week, days);
  }
  const weeks = [...grouped.entries()].map(([week, days]) => ({ week, attended: days.length, pending: days.filter(item => item.pending).map(item => item.date) }));
  let streak = 0;
  for (const week of [...weeks].reverse()) {
    if (!week.pending.length) break;
    streak++;
  }
  return { weeks, streak };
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
      if (trainingTime(now) < TRAINING_PRESENTATION.start) throw new ManagementError('A apresentação começa às 11h.', 409);
      if (current.presentedAt) return { record: current, changed: false };
      return { record: { ...current, presentedAt: now }, changed: true };
    }
    if (date === today && trainingTime(now) < TRAINING_PRESENTATION.start) throw new ManagementError('A avaliação oral começa às 11h.', 409);
    if (!Object.hasOwn(TRAINING_DECISIONS, input.decision)) throw new ManagementError('Selecione o resultado da revisão.');
    const question = managementText(input.question, 8, 400, 'Registre a pergunta que fez ao aluno.');
    const explanation = managementText(input.explanation, 8, 500, 'Registre o que o aluno conseguiu explicar ou demonstrar.');
    return { record: { ...current, ...(date === today && !current.presentedAt ? { presentedAt: now } : {}), review: { question, explanation, decision: input.decision, at: now } }, changed: true };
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
    const source = managementText(input.source, input.activity === 'research' ? 4 : 0, 500, 'Informe a fonte consultada na pesquisa.');
    const photo = trainingPhoto(input.photo);
    return { record: { ...current, evidence: { ...current.evidence, [block.id]: { id: input.id, activity: input.activity, text, source, at: now } } }, changed: true, photo };
  }

  if (current.presentation?.id === input.id) return { record: current, changed: false };
  if (current.presentation) throw new ManagementError('A avaliação de hoje já foi entregue.', 409);
  if (!withinTrainingWindow(time, TRAINING_SUBMISSION)) throw new ManagementError('Envie o resumo entre 10h40 e 11h, no horário de Brasília.', 409);
  if (!TRAINING_EVIDENCE_WINDOWS.every(({ id }) => current.evidence[id])) throw new ManagementError('Registre as três evidências com foto (início, desenvolvimento e resultado) antes de enviar a avaliação.', 409);
  const summary = {
    delivered: managementText(input.delivered, 12, 300, 'Descreva a missão e sua contribuição individual.'),
    learned: managementText(input.learned, 12, 300, 'Descreva o resultado e como o conferiu.'),
    next: managementText(input.next, 12, 300, 'Descreva a melhoria e o próximo passo.'),
  };
  return { record: { ...current, presentation: { ...summary, id: input.id, at: now } }, changed: true };
}
