// Shared engineering continuity notes use the already-approved, season-scoped
// agenda projection. They are not agenda appointments, evaluations or XP.
import { validDate } from './teamProcesses.js';
import { parseClosingEvidence } from './quickClosing.js';

export const HANDOFF_TYPE = 'Passagem de bastão';
export const HANDOFF_FRONTS = ['Garras', 'Programação', 'Montagem e robô', 'Projeto de inovação', 'Gestão e comunicação', 'Outra frente'];
export const isHandoffEvent = (event) => event?.type === HANDOFF_TYPE;
const clean = (value, label, max = 300) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < 3 || text.length > max) throw Error(label + ' (3 a ' + max + ' caracteres).');
  return text.replace(/\r?\n/g, ' ');
};

export function handoffFromClosing(closing) {
  if (!closing) return { result: '', evidence: '', next: '' };
  const ref = parseClosingEvidence(closing.learned);
  // Never copy a student's old private learning, identification, help or discussion.
  return {
    result: String(closing.delivered || ''),
    evidence: ['recorded', 'pending'].includes(ref.status) ? ref.label + ': ' + ref.text : '',
    next: String(closing.next || ''),
  };
}

export function makeHandoffEvent({ seasonId, date, today, startDate, front, result, evidence, next, reviewed }) {
  if (!/^[\w-]{1,128}$/.test(seasonId || '') || !validDate(date) || !validDate(today) || !validDate(startDate) || date < startDate || date > today) throw Error('Selecione um dia de treino dentro da temporada ativa.');
  if (!HANDOFF_FRONTS.includes(front)) throw Error('Escolha a frente de trabalho.');
  if (reviewed !== true) throw Error('Confira se a passagem contém apenas informação técnica que pode ser compartilhada com a equipe.');
  const description = [
    'Último teste e resultado: ' + clean(result, 'Informe o teste e o resultado'),
    'Evidência: ' + clean(evidence, 'Informe a referência real ou o que ficou pendente', 340),
    'Próximo passo: ' + clean(next, 'Informe o próximo passo'),
  ].join('\n');
  return {
    seasonId, type: HANDOFF_TYPE, title: 'Passagem de bastão · ' + front,
    date, time: '', priority: 'normal', status: 'concluido',
    location: front, description, author: 'Equipe',
  };
}

export function getHandoffNotes(rows = [], seasonId) {
  return rows.filter(row => isHandoffEvent(row) && row.seasonId === seasonId && validDate(row.date) && HANDOFF_FRONTS.includes(row.location) && typeof row.description === 'string')
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
}
