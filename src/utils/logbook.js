import { recordDate } from './workspaceRecords.js';

export const getLogbookEntryDate = (entry) => recordDate(entry?.date) || new Date(0);
export const sortLogbookEntries = (entries) => [...entries].sort((a, b) => getLogbookEntryDate(b) - getLogbookEntryDate(a));
export const getLogbookStudentId = (entry) => entry?.refPath?.split('/')[1] || entry?.studentId || null;

export function getLogbookEntryWordCount(entry) {
  return entry?.wordCount || (entry?.text || '').trim().split(/\s+/).filter(Boolean).length;
}

export function getLogbookEntryPreview(entry, maxLength = 200) {
  const text = entry?.text?.trim() || '';
  return text.length <= maxLength ? text : text.slice(0, maxLength).trim() + '...';
}

export function getLogbookEntryTags(entry) {
  if (Array.isArray(entry?.tags) && entry.tags.length) return entry.tags;
  const tags = (entry?.text || '').match(/#[^\s#]+/g) || [];
  return [...new Set(tags.map((tag) => tag.toLowerCase()))];
}

export function buildLogbookWeekOptions(entries, currentWeekData) {
  const weeks = new Map();
  for (const entry of sortLogbookEntries(entries)) {
    const value = String(entry.weekId ?? 'general');
    if (!weeks.has(value)) weeks.set(value, { value, label: entry.weekName || 'Semana ' + (entry.weekId || 'Geral') });
  }
  const options = [...weeks.values()];
  if (currentWeekData && !weeks.has(String(currentWeekData.id))) {
    options.unshift({ value: String(currentWeekData.id), label: currentWeekData.weekName || 'Semana atual' });
  }
  return [{ value: 'all', label: 'Todas as semanas' }, ...options];
}

export function groupLogbookEntriesByWeek(entries) {
  const groups = new Map();
  for (const entry of sortLogbookEntries(entries)) {
    const key = String(entry.weekId ?? 'general');
    if (!groups.has(key)) groups.set(key, { key, weekId: entry.weekId ?? 0, weekName: entry.weekName || 'Semana ' + (entry.weekId || 'Geral'), entries: [] });
    groups.get(key).entries.push(entry);
  }
  return [...groups.values()].sort((a, b) => b.weekId - a.weekId || getLogbookEntryDate(b.entries[0]) - getLogbookEntryDate(a.entries[0]));
}
