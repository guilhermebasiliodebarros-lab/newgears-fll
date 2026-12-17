import { validDate } from './teamProcesses.js';

export const MANAGEMENT_VERSION = 1;
export const OCCURRENCE_DAYS = 14;
export const OCCURRENCE_LIMIT = 3;
export const TEAM_TIME_ZONE = 'America/Sao_Paulo';

export const PREVIOUS_TRAINING_REVIEW = {
  start: '09:30', end: '09:50', title: 'Avaliação do treino anterior',
  detail: 'Use a rubrica para avaliar o trabalho de ontem. Quando não houve treino ontem, este horário pode ser usado para reposições.',
};

export const TRAINING_PRESENTATION = { start: '11:00', end: '11:20', title: 'Avaliação final do treino', detail: 'Apresente ao técnico o que fez, o que pesquisou e as evidências registradas durante a manhã.' };

export const TRAINING_BLOCKS = [
  { start: '07:00', end: '07:15', title: 'Chamada e alinhamento', detail: 'Defina a responsabilidade e a entrega de cada integrante.' },
  { start: '07:15', end: '09:00', title: 'Primeiro bloco de trabalho', detail: 'Execute o plano e sinalize impedimentos assim que aparecerem.' },
  { start: '09:00', end: '09:30', title: 'Pausa da equipe', detail: 'Lanche das 09h às 09h20 e retorno às atividades às 09h30.', pause: true },
  PREVIOUS_TRAINING_REVIEW,
  { start: PREVIOUS_TRAINING_REVIEW.end, end: '10:40', title: 'Segundo bloco de trabalho', detail: 'Desenvolva, teste e confira se o resultado atende ao combinado.' },
  { start: '10:40', end: '11:00', title: 'Organização para a avaliação', detail: 'Separe as evidências e prepare uma explicação do que fez. Guarde os materiais.' },
  TRAINING_PRESENTATION,
];

export const CONDUCT_RULES = {
  distraction: { title: 'Jogos e entretenimento durante a atividade', detail: 'Use os equipamentos para a tarefa combinada durante os blocos de trabalho.' },
  interruption: { title: 'Interrupções após orientação', detail: 'Respeite a explicação e o trabalho dos colegas. Retome a atividade quando orientado.' },
  authorization: { title: 'Uso ou alteração sem autorização', detail: 'Combine antes de alterar material, montagem, arquivos ou código de outro grupo.' },
  safety: { title: 'Descumprimento de orientação de segurança', detail: 'Use ferramentas e equipamentos que exigem supervisão com autorização. Procure um adulto imediatamente em caso de risco.', urgent: true },
  refusal: { title: 'Recusa da atividade combinada', detail: 'Cumpra a responsabilidade atribuída depois de receber instruções e ter oportunidade de pedir ajuda.' },
  respect: { title: 'Ofensa, intimidação ou agressão', detail: 'Respeite as pessoas. Procure um adulto imediatamente em caso de intimidação ou agressão.', urgent: true },
  authorship: { title: 'Autoria ou registro incorreto', detail: 'Identifique as contribuições e registre os resultados de forma fiel.' },
};

export const OCCURRENCE_STATUSES = {
  orientation: 'Orientação', pending: 'Aguardando análise', confirmed: 'Confirmada', voided: 'Anulada',
};

const dayFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: TEAM_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormatter = new Intl.DateTimeFormat('pt-BR', { timeZone: TEAM_TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const teamDay = (date = new Date()) => dayFormatter.format(date);
export const teamTime = (instant) => timeFormatter.format(new Date(instant));
export const showDay = (date) => validDate(date) ? date.split('-').reverse().join('/') : '';
export const isManagementId = (id) => typeof id === 'string' && /^[\w-]{1,128}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);

export function addCalendarDays(date, amount) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

export function activeManagementProfile(settings) {
  const profile = settings?.managementProfile;
  const hasStart = profile?.startDatePending === true ? profile.startDate === '' : validDate(profile?.startDate);
  return profile?.version === MANAGEMENT_VERSION && isManagementId(profile.seasonId)
    && profile.seasonId === settings.activeSeasonId && hasStart ? profile : null;
}

export function nextManagementProfile(options, seasonId) {
  if (options.managementVersion !== MANAGEMENT_VERSION || !isManagementId(seasonId)) return null;
  if (options.startDatePending === true && !options.startDate) return { version: MANAGEMENT_VERSION, seasonId, startDate: '', startDatePending: true };
  return validDate(options.startDate) ? { version: MANAGEMENT_VERSION, seasonId, startDate: options.startDate } : null;
}

export function occurrenceWindow(occurrences, date) {
  const start = addCalendarDays(date, 1 - OCCURRENCE_DAYS);
  const entries = occurrences.filter((item) => item.status === 'confirmed' && item.date >= start && item.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  const first = entries[0];
  return {
    start, through: date, entries, count: entries.length,
    nextExpiry: first ? addCalendarDays(first.date, OCCURRENCE_DAYS) : '',
    lastDay: first ? addCalendarDays(first.date, OCCURRENCE_DAYS - 1) : '',
  };
}

export function windowMessages(window) {
  if (!window.nextExpiry) return ['A janela acompanha os 14 dias corridos mais recentes.'];
  const notes = ['A ocorrência mais antiga sai da contagem em ' + showDay(window.nextExpiry) + ', às 00h (horário de Brasília).'];
  if (window.count === OCCURRENCE_LIMIT - 1) notes.push('Uma nova ocorrência confirmada por um fato ocorrido até ' + showDay(window.lastDay) + ' pode abrir a revisão de permanência.');
  return notes;
}

export class ManagementError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function managementText(value, min, max, message) {
  const result = typeof value === 'string' ? value.trim() : '';
  if (result.length < min || result.length > max) throw new ManagementError(message);
  return result;
}

export function managementEmail(value) {
  const email = managementText(value, 0, 254, 'Confira o endereço de e-mail.').toLowerCase();
  if (email && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) throw new ManagementError('Confira o endereço de e-mail.');
  return email;
}

export function managementEmailList(input) {
  const emails = Array.isArray(input) ? input : [];
  if (emails.length > 5) throw new ManagementError('Informe até cinco e-mails da gestão.');
  return [...new Set(emails.map(managementEmail).filter(Boolean))];
}

export function managementContacts(input = {}) {
  const coachEmail = managementEmail(input.coachEmail);
  const managementEmails = managementEmailList(input.managementEmails);
  if (input.emailEnabled === true && (!coachEmail || !managementEmails.length)) throw new ManagementError('Informe o e-mail do técnico e ao menos um da gestão para ativar os avisos.');
  return { coachEmail, managementEmails, emailEnabled: input.emailEnabled === true };
}

export function occurrenceRecipients(contacts, studentEmail) {
  return [...new Set([contacts.coachEmail, ...contacts.managementEmails, studentEmail].filter(Boolean))].sort();
}

export function occurrenceEmail(occurrence, window, openedReview, appUrl = '') {
  return {
    subject: 'New Gears · Aviso privado de ocorrência',
    text: [
      'Uma ocorrência da equipe foi confirmada. Data do fato: ' + showDay(occurrence.date) + '.',
      'De ' + showDay(window.start) + ' a ' + showDay(window.through) + ': ' + window.count + ' ocorrência(s) confirmada(s). O limite para abrir uma revisão é ' + OCCURRENCE_LIMIT + '.',
      ...windowMessages(window),
      openedReview ? 'Foi aberta uma revisão de permanência. Consulte o acompanhamento no sistema.' : '',
      'Acesse o painel de Convivência para consultar os detalhes conforme seu perfil.',
      appUrl,
    ].filter(Boolean).join('\n\n'),
  };
}

export const emptyMemberManagement = () => ({ email: '', occurrences: [], cases: [] });

// The delivery check always uses fictional facts, independent of the current season.
export function sampleOccurrenceMail(trial = { date: '2027-02-17', through: '2027-02-17', first: '2027-02-08', count: 2, openedReview: false }) {
  const { date, through, first, count, openedReview } = trial || {};
  if (![date, through].every((value) => typeof value === 'string' && validDate(value) && /^20\d\d-/.test(value))
    || date > through || !Number.isInteger(count) || count < 0 || count > 200 || typeof openedReview !== 'boolean') {
    throw new ManagementError('Confira os dados da ocorrência de teste.');
  }
  const start = addCalendarDays(through, 1 - OCCURRENCE_DAYS);
  const inWindow = date >= start;
  if ((count === 0 && (inWindow || first !== '')) || (count > 0 && (typeof first !== 'string' || !validDate(first)
    || first < start || first > through || (inWindow && (first > date || (count === 1 && first !== date)))))) {
    throw new ManagementError('Confira a janela de contagem da ocorrência de teste.');
  }
  const window = { start, through, count, nextExpiry: first && addCalendarDays(first, OCCURRENCE_DAYS), lastDay: first && addCalendarDays(first, OCCURRENCE_DAYS - 1) };
  const message = occurrenceEmail({ date }, window, openedReview);
  return {
    subject: '[TESTE] ' + message.subject,
    text: 'Mensagem de teste de entrega. As datas e ocorrências deste exemplo são fictícias.\n\n' + message.text,
  };
}

function thresholdWindow(occurrences, date) {
  const until = addCalendarDays(date, OCCURRENCE_DAYS - 1);
  const possibleEnds = [...new Set(occurrences.filter((item) => item.status === 'confirmed' && item.date >= date && item.date <= until).map((item) => item.date))].sort();
  return possibleEnds.map((end) => occurrenceWindow(occurrences, end)).find((window) => window.count >= OCCURRENCE_LIMIT);
}

function validateOccurrence(input, date, startDate) {
  if (!validDate(input.date) || input.date < startDate || input.date > date) throw new ManagementError('Informe uma data entre o início da temporada e hoje.');
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(input.time || '')) throw new ManagementError('Informe o horário aproximado do fato.');
  if (!Object.hasOwn(CONDUCT_RULES, input.rule)) throw new ManagementError('Escolha a regra correspondente ao fato.');
  const duringWork = TRAINING_BLOCKS.some((block) => !block.pause && input.time >= block.start && input.time < block.end);
  if (input.status === 'pending' && ['distraction', 'interruption', 'refusal'].includes(input.rule) && !duringWork) {
    throw new ManagementError('Essa regra conta apenas durante os blocos de trabalho. Confira o horário ou registre uma orientação.');
  }
  return { date: input.date, time: input.time, rule: input.rule, facts: managementText(input.facts, 10, 420, 'Descreva o fato em 10 a 420 caracteres.') };
}

export function updateConduct(member, input, { actor, today, now, startDate }) {
  const occurrences = [...member.occurrences];
  const cases = [...member.cases];
  const recordIndex = occurrences.findIndex((item) => item.id === input.id);
  const record = occurrences[recordIndex];
  const identity = { by: actor.name, byId: actor.uid, at: now };
  const result = { member: { ...member, occurrences, cases } };
  if (input.action === 'record') {
    if (!isManagementId(input.id)) throw new ManagementError('Identificador de ocorrência inválido.');
    if (record) return { member, unchanged: true };
    if (occurrences.length >= 200) throw new ManagementError('Este histórico chegou ao limite de registros do ciclo.');
    if (!['pending', 'orientation'].includes(input.status)) throw new ManagementError('Escolha o tipo de registro.');
    const data = validateOccurrence(input, today, startDate);
    if (occurrences.some((item) => item.date === data.date && item.time === data.time && item.status !== 'voided' && item.facts.toLowerCase() === data.facts.toLowerCase())) {
      throw new ManagementError('Já existe um registro desse mesmo fato.', 409);
    }
    occurrences.push({ ...data, id: input.id, status: input.status, recorded: identity });
    return result;
  }

  if (input.action === 'resolve') {
    const index = cases.findIndex((item) => item.id === input.id);
    const review = cases[index];
    if (!review || review.status !== 'open') throw new ManagementError('Confira se a revisão ainda está aberta.', 409);
    if (!['retained', 'removed'].includes(input.decision)) throw new ManagementError('Escolha a decisão sobre a permanência.');
    const reason = managementText(input.reason, 10, 350, 'Justifique a decisão em 10 a 350 caracteres.');
    if (input.heardStudent !== true || input.reviewedBySchool !== true) throw new ManagementError('Confirme a escuta do aluno e a revisão com a coordenação.');
    const replacementId = input.decision === 'removed' ? input.replacementId || '' : '';
    if (replacementId && !isManagementId(replacementId)) throw new ManagementError('Confira o suplente selecionado.');
    cases[index] = { ...review, status: input.decision, reason, resolution: identity, replacementId };
    return { ...result, removed: input.decision === 'removed', replacementId };
  }

  if (!record) throw new ManagementError('Ocorrência não encontrada.', 404);
  if (input.action === 'respond') {
    if (record.status !== 'pending') throw new ManagementError('A manifestação pode ser registrada enquanto a análise estiver aberta.', 409);
    const text = managementText(input.response, 3, 350, 'Escreva sua manifestação em 3 a 350 caracteres.');
    occurrences[recordIndex] = { ...record, response: { text, ...identity } };
    return result;
  }
  if (input.action === 'confirm') {
    if (record.status === 'confirmed') return { member, unchanged: true };
    if (record.status !== 'pending') throw new ManagementError('Apenas uma ocorrência em análise pode ser confirmada.', 409);
    const followUp = managementText(input.followUp, 5, 320, 'Registre a orientação dada ou o plano de correção em 5 a 320 caracteres.');
    const confirmed = { ...record, status: 'confirmed', followUp, confirmation: identity };
    occurrences[recordIndex] = confirmed;
    const trigger = thresholdWindow(occurrences, record.date);
    let openedReview = false;
    if (trigger && !cases.some((item) => item.status === 'open')) {
      cases.push({ id: record.id, status: 'open', through: trigger.through, occurrenceIds: trigger.entries.map((item) => item.id), opened: identity });
      openedReview = true;
    }
    return { ...result, confirmed, openedReview };
  }
  if (input.action === 'void') {
    if (!['confirmed', 'pending'].includes(record.status)) throw new ManagementError('O registro já foi encerrado.', 409);
    const reason = managementText(input.reason, 5, 320, 'Justifique a anulação em 5 a 320 caracteres.');
    occurrences[recordIndex] = { ...record, status: 'voided', cancellation: { reason, ...identity } };
    cases.forEach((item, index) => {
      if (item.status !== 'open' || !item.occurrenceIds.includes(record.id)) return;
      const originalWindow = occurrenceWindow(occurrences, item.through);
      const remaining = originalWindow.count >= OCCURRENCE_LIMIT ? originalWindow : occurrenceWindow(occurrences, today);
      cases[index] = remaining.count >= OCCURRENCE_LIMIT
        ? { ...item, through: remaining.through, occurrenceIds: remaining.entries.map((entry) => entry.id) }
        : { ...item, status: 'invalidated', resolution: identity };
    });
    return result;
  }
  throw new ManagementError('Operação de convivência indisponível.', 405);
}

export function memberConductView(member, technical) {
  if (technical) return { email: member.email, occurrences: member.occurrences, cases: member.cases };
  return {
    occurrences: member.occurrences.map(({ id, status, rule, date, time, facts, followUp, response, cancellation }) => ({
      id, status, rule, date, time, facts, followUp, response: response ? { text: response.text } : null, cancellation: cancellation ? { reason: cancellation.reason } : null,
    })),
    cases: member.cases.map(({ id, status }) => ({ id, status })),
  };
}

export function dailyContent(kind, input) {
  if (kind === 'help') return { message: managementText(input.message, 3, 300, 'Descreva o impedimento em 3 a 300 caracteres.') };
  if (kind === 'closing') return {
    delivered: managementText(input.delivered, 3, 300, 'Descreva o resultado em 3 a 300 caracteres.'),
    learned: managementText(input.learned, 3, 300, 'Descreva o aprendizado em 3 a 300 caracteres.'),
    next: managementText(input.next, 3, 300, 'Descreva o próximo passo em 3 a 300 caracteres.'),
  };
  throw new ManagementError('Atividade do dia inválida.');
}
