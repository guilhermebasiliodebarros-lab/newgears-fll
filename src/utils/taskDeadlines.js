import { showDay } from './seasonManagement.js';
import { validDate } from './teamProcesses.js';

export const validTaskTime = (time) => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function normalizeTaskTime(date, time) {
  if (!date || !time) return '';
  if (!validDate(date) || !validTaskTime(time)) throw new Error('Informe um horário de prazo válido.');
  return time;
}

export function taskDeadlinePassed({ dueDate, dueTime }, today, time = '') {
  return validDate(dueDate) && (dueDate < today || (dueDate === today && validTaskTime(dueTime) && time >= dueTime));
}

export function taskDeadlineLabel({ dueDate, dueTime }) {
  return validDate(dueDate) ? showDay(dueDate) + (validTaskTime(dueTime) ? ' às ' + dueTime : '') : '';
}
