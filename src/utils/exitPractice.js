import { showDay, TEAM_TIME_ZONE, teamDay } from './seasonManagement.js';
import { recordDate, recordDay } from './workspaceRecords.js';

export const EXIT_PRACTICE_SLOTS = 8;

const dateTimeFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TEAM_TIME_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});
const metricFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

function numericValue(value) {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function prepareExitPracticeRuns(history) {
  const runs = [];
  for (const entry of history) {
    const exitNumber = Number(entry?.exitNumber);
    if (entry?.practiceType !== 'exit_practice' || !Number.isInteger(exitNumber) || exitNumber < 1 || exitNumber > EXIT_PRACTICE_SLOTS) continue;

    const storedDate = entry.date || entry.createdAt;
    const dateOnly = typeof storedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(storedDate);
    const instant = dateOnly ? null : recordDate(storedDate);
    const day = dateOnly ? recordDay(storedDate) : instant ? teamDay(instant) : '';
    const score = numericValue(entry.score);
    const time = numericValue(entry.time);
    runs.push({
      ...entry,
      exitNumber,
      day,
      timestamp: instant?.getTime() ?? 0,
      dateLabel: instant ? dateTimeFormat.format(instant) : showDay(day) || 'Sem data',
      score: score != null && score >= 0 ? score : null,
      time: time > 0 ? time : null,
    });
  }
  return runs.sort((left, right) => right.day.localeCompare(left.day) || right.timestamp - left.timestamp);
}

export function filterExitPracticeRuns(runs, startDate, endDate) {
  if (!startDate && !endDate) return runs;
  return runs.filter(({ day }) => day && (!startDate || day >= startDate) && (!endDate || day <= endDate));
}

export function buildExitPracticeReport(runs) {
  const exits = Array.from({ length: EXIT_PRACTICE_SLOTS }, () => []);
  for (const run of runs) exits[run.exitNumber - 1].push(run);

  return exits.map((exitRuns, index) => {
    let bestScore = null;
    let bestTime = null;
    let attempts = 0;
    let successes = 0;
    for (const run of exitRuns) {
      if (run.score !== null) bestScore = Math.max(bestScore ?? run.score, run.score);
      if (run.time !== null) bestTime = Math.min(bestTime ?? run.time, run.time);
      const recordedSuccesses = numericValue(run.successes);
      if (recordedSuccesses !== null) {
        attempts += numericValue(run.attempts) || 1;
        successes += recordedSuccesses;
      }
    }
    return {
      exitNumber: index + 1,
      runs: exitRuns,
      firstRun: exitRuns.at(-1) ?? null,
      latestRun: exitRuns[0] ?? null,
      bestScore,
      bestTime,
      attempts,
      successes,
    };
  });
}

export function averageExitPractice(runs) {
  const mean = (key) => {
    const measured = runs.map((run) => run[key]).filter(Number.isFinite);
    return measured.length ? measured.reduce((sum, value) => sum + value, 0) / measured.length : null;
  };
  return { score: mean('score'), time: mean('time') };
}

export function dailyExitPracticeSeries(runs) {
  const byDay = new Map();
  for (const run of [...runs].reverse()) {
    if (!byDay.has(run.day)) byDay.set(run.day, []);
    byDay.get(run.day).push(run);
  }
  return Array.from(byDay, ([day, tests]) => ({
    id: day,
    day,
    dateLabel: showDay(day) || 'Sem data',
    count: tests.length,
    ...averageExitPractice(tests),
  }));
}

export const formatExitMetric = (value, unit) => value == null ? '—' : `${metricFormat.format(value)} ${unit}`;

export function formatExitChange(latest, previous, key, unit) {
  if (latest?.[key] == null || previous?.[key] == null) return '—';
  const change = latest[key] - previous[key];
  return `${change > 0 ? '+' : ''}${formatExitMetric(change, unit)}`;
}
