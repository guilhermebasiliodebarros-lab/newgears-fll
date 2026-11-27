import assert from 'node:assert/strict';
import {
  averageExitPractice,
  buildExitPracticeReport,
  dailyExitPracticeSeries,
  filterExitPracticeRuns,
  formatExitChange,
  prepareExitPracticeRuns,
} from '../src/utils/exitPractice.js';

export function runExitPracticeTests() {
  const exit = (id, exitNumber, date, score = 20, time = 40) => ({ id, practiceType: 'exit_practice', exitNumber, date, score, time });
  const history = [
    exit('after', 1, '2026-11-27T03:00:00Z', 90, 12),
    exit('legacy-day', '7', '2026-11-26', '0', '28'),
    { ...exit('closing-day', 1, '2026-11-27T02:59:59Z', 60, 35), successes: 0, attempts: 1 },
    exit('before', 1, '2026-11-25T02:59:59Z'),
    exit('opening-day', 2, '2026-11-25T03:00:00Z', 100, 20),
    { ...exit('created-at', 7, '', 40, null), createdAt: { seconds: Date.parse('2026-11-26T13:00:00Z') / 1000 } },
    exit('undated', 8, ''),
    { ...exit('full-round', 1, '2026-11-26', 400, 150), practiceType: 'full_round' },
    exit('invalid-number', 2.5, '2026-11-26'),
    ...Array.from({ length: 22 }, (_, index) => exit(`attempt-${index}`, 1, `2026-11-25T15:${String(index).padStart(2, '0')}:00Z`)),
  ];

  const all = prepareExitPracticeRuns(history);
  assert.equal(all.length, 29);
  assert.equal(all.find(({ id }) => id === 'legacy-day').score, 0);
  assert.equal(all.find(({ id }) => id === 'legacy-day').day, '2026-11-26');
  assert.equal(all.find(({ id }) => id === 'created-at').time, null);
  assert.equal(buildExitPracticeReport(all)[7].runs.length, 1, 'Existing extra exits remain queryable');

  const period = filterExitPracticeRuns(all, '2026-11-25', '2026-11-26');
  assert.equal(period.length, 26);
  assert.equal(period[0].id, 'closing-day');
  assert.equal(period.at(-1).id, 'opening-day');
  assert.deepEqual(filterExitPracticeRuns(all, '2026-11-27', '').map(({ id }) => id), ['after']);
  assert.deepEqual(filterExitPracticeRuns(all, '', '2026-11-24').map(({ id }) => id), ['before']);
  assert.equal(filterExitPracticeRuns(all, '2026-11-26', '2026-11-26').length, 3);
  assert.deepEqual(filterExitPracticeRuns(all, '2026-11-27', '2026-11-26'), []);

  const report = buildExitPracticeReport(period);
  assert.equal(report[0].runs.length, 23, 'Individual charts can use every test in the period');
  assert.equal(report[0].bestScore, 60);
  assert.equal(report[0].bestTime, 35);
  assert.equal(report[0].attempts, 1);
  assert.equal(report[0].successes, 0);
  assert.equal(formatExitChange(report[0].latestRun, report[0].firstRun, 'score', 'pts'), '+40 pts');
  assert.equal(formatExitChange(report[0].latestRun, report[0].firstRun, 'time', 's'), '-5 s');

  const daily = dailyExitPracticeSeries(period);
  assert.deepEqual(daily.map(({ day, count }) => [day, count]), [['2026-11-25', 23], ['2026-11-26', 3]]);
  assert.equal(daily[0].score, 540 / 23);
  assert.equal(daily[1].score, 100 / 3);
  assert.equal(daily[1].time, 31.5);
  assert.deepEqual(averageExitPractice(period), { score: 640 / 26, time: 963 / 25 });
}
