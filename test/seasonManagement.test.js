import assert from 'node:assert/strict';
import { handleManagementRequest } from '../server/management/api.js';
import { activeManagementProfile, nextManagementProfile, occurrenceWindow, teamDay } from '../src/utils/seasonManagement.js';
import { dailyReviewPhase } from '../src/utils/dailyTrainingReview.js';

const date = '2027-02-17';
const now = new Date(date + 'T13:00:00Z');
const season = 'cycle';
const root = 'seasonManagement/' + season;
const workspacePath = 'settings/workspace_season';
const profile = nextManagementProfile({ managementVersion: 1, startDate: '2027-02-01' }, season);
const coach = { uid: 'coach', role: 'admin', name: 'Técnico' };
const student = { uid: 'member', studentId: 'ana', role: 'student', name: 'Ana' };
const other = { uid: 'other', studentId: 'other', role: 'student', name: 'Outro aluno' };
const env = { TEAM_MANAGEMENT_ENABLED: 'true', EMAIL_API_KEY: 'test-key', EMAIL_FROM: 'New Gears <avisos@example.test>', APP_URL: 'https://example.test/' };

function inMemoryStore(initial) {
  const items = structuredClone(initial);
  const get = (path) => {
    const item = items[path];
    return item ? { ...structuredClone(item), id: path.split('/').at(-1) } : null;
  };
  let pending = Promise.resolve();
  return {
    items, get,
    list: (path) => Object.keys(items).filter((key) => key.startsWith(path + '/') && !key.slice(path.length + 1).includes('/')).map(get),
    xpHistory: () => Object.keys(items).filter((path) => path.startsWith('xpRecords/')).map(get),
    dailyReviewDays: (root) => Object.keys(items).filter((path) => path.startsWith(root + '/trainingReviewDays/')).map(get),
    weeklyReviews: (root, { week, makeupStudentId } = {}) => Object.keys(items).filter((path) => path.startsWith(root + '/trainingReviews/')).map(get)
      .filter((record) => week ? record.week === week : record.makeupStudentId && (!makeupStudentId || record.makeupStudentId === makeupStudentId)),
    byDay: (path, day) => Object.keys(items).filter((key) => key.startsWith(path + '/days/' + day + '__')).map(get),
    assessments: (path, from, through) => Object.keys(items).filter((key) => /^\d{4}-\d{2}-\d{2}__[\w-]+$/.test(key.slice((path + '/trainingAssessments/').length)) && key.startsWith(path + '/trainingAssessments/'))
      .map(get).filter((row) => row.date >= from && row.date <= through),
    async transaction(work) {
      const run = pending.then(async () => {
        const writes = [];
        const answer = await work({ get, set: (...args) => writes.push(args) });
        for (const [path, value, merge] of writes) items[path] = { ...(merge ? items[path] : {}), ...structuredClone(value) };
        return answer;
      });
      pending = run.catch(() => {});
      return run;
    },
  };
}

function initialState() {
  return {
    [workspacePath]: { activeSeasonId: season, managementProfile: profile, planningConfig: { participantIds: ['ana', 'other'], captainIds: [], traineeIds: [] } },
    'students/ana': { name: 'Ana', status: 'active' },
    'students/other': { name: 'Outro aluno', status: 'active' },
    'students/nina': { name: 'Nina', status: 'inactive' },
  };
}

function harness(store, fetcher = async () => new Response(null, { status: 201 })) {
  return async (data, { as = coach, get = {}, scope = season, clock = now, configuration = env } = {}) => {
    const query = new URLSearchParams({ season: scope, ...get });
    const request = new Request('https://example.test/api/team-management?' + query, data ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    } : {});
    const response = await handleManagementRequest(request, configuration, { store, now: clock, authenticate: async () => as, fetch: fetcher });
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    return { status: response.status, data: await response.json() };
  };
}

const incident = (id, occurredOn = date) => ({ action: 'record', id, studentId: 'ana', date: occurredOn, time: '08:45', facts: 'O trabalho foi interrompido pelo jogo durante o treino. Registro ' + id, status: 'pending', rule: 'distraction' });
const confirm = (id) => ({ action: 'confirm', id, studentId: 'ana', followUp: 'Aluno orientado a retomar a atividade.' });
const resolution = (id) => ({ action: 'resolve', id, studentId: 'ana', decision: 'removed', replacementId: 'nina', reason: 'Decisão conferida com os registros do ciclo.', heardStudent: true, reviewedBySchool: true });

export async function runSeasonManagementTests() {
  assert.equal(teamDay(new Date('2027-02-18T02:59:00Z')), date);
  assert.equal(teamDay(new Date('2027-02-18T03:00:00Z')), '2027-02-18');
  assert.equal(activeManagementProfile({ activeSeasonId: 'other', managementProfile: profile }), null);
  assert.equal(nextManagementProfile({ startDate: date }, season), null);
  assert.equal(occurrenceWindow([{ id: 'old', status: 'confirmed', date: '2027-02-04', time: '07:30' }], date).nextExpiry, '2027-02-18');
  assert.equal(occurrenceWindow([{ id: 'old', status: 'confirmed', date: '2027-02-04', time: '07:30' }], '2027-02-18').count, 0);
  await checkTrainingAssessments();
  await checkDailyTrainingReviews();

  const store = inMemoryStore(initialState());
  const requests = [];
  let rejectMail = false;
  const call = harness(store, async (_, options) => {
    requests.push({ payload: JSON.parse(options.body), key: options.headers['Idempotency-Key'] });
    return new Response(null, { status: rejectMail ? 429 : 201 });
  });
  const xpConfig = { ...env, TEAM_XP_COACH_UID: coach.uid };
  const xpQuery = { section: 'xp' };
  store.items['xpRecords/a'] = { seasonId: season, studentId: 'ana', amount: 20, reason: 'Entrega da Ana' };
  store.items['xpRecords/b'] = { seasonId: season, studentId: 'other', amount: 20, reason: 'Oculto' };
  store.items['xpRecords/c'] = { seasonId: 'old', studentId: 'ana', amount: 20, reason: 'Anterior' };
  const personal = await call(null, { as: student, get: xpQuery, configuration: xpConfig });
  assert.equal(personal.status, 200);
  assert.equal('ranking' in personal.data, false);
  assert.deepEqual(personal.data.records.map((entry) => entry.reason), ['Entrega da Ana']);
  assert.equal((await call(null, { as: student, get: { ...xpQuery, studentId: 'other' }, configuration: xpConfig })).status, 403);
  assert.equal((await call(null, { as: { ...coach, uid: 'second-coach' }, get: xpQuery, configuration: xpConfig })).status, 403);
  assert.equal((await call(null, { get: xpQuery })).status, 403);
  const leaderboard = await call(null, { get: xpQuery, configuration: xpConfig });
  assert.deepEqual(leaderboard.data.ranking.map((row) => [row.id, row.place]), [['ana', 1], ['other', 1]]);
  assert.equal((await call(incident('inactive'), { configuration: {} })).status, 503);
  assert.equal((await call(incident('legacy'), { scope: 'old' })).status, 409);
  assert.equal((await call(incident('student-cannot'), { as: student })).status, 403);
  assert.equal((await call({ ...incident('pause'), time: '09:10' })).status, 400);
  assert.equal((await call({ ...incident('orientation'), time: '09:10', status: 'orientation' })).status, 200);
  assert.equal((await call(incident('future', '2027-02-18'))).status, 400);
  assert.equal((await call({ action: 'save-contacts', coachEmail: 'coach@example.test', managementEmails: ['management@example.test'], emailEnabled: true })).status, 200);
  assert.equal((await call({ action: 'student-email', studentId: 'ana', email: 'ana@example.test' })).status, 200);
  assert.equal((await call({ action: 'reserve', studentId: 'nina', ready: true, note: 'Pronta para integrar a equipe.' })).status, 200);

  await call(incident('one', '2027-02-04'));
  await call(confirm('one'));
  await call(incident('two', '2027-02-14'));
  const second = await call(confirm('two'));
  assert.equal(second.data.mail.status, 'sent');
  assert.equal(requests[1].payload.length, 3);
  assert.deepEqual(requests[1].payload.map((item) => item.to), [['ana@example.test'], ['coach@example.test'], ['management@example.test']]);
  assert.match(requests[1].payload[0].text, /18\/02\/2027.*00h/);
  assert.doesNotMatch(requests[1].payload[0].text, /interrompido|Ana|coach@example/);

  await call(incident('three'));
  await call(incident('three'));
  assert.equal(requests.length, 2);
  const own = (await call(null, { as: student, get: { section: 'conduct', studentId: 'other' } })).data.member;
  assert.equal(own.occurrences.at(-1).id, 'three');
  assert.equal('email' in own, false);
  assert.equal('recorded' in own.occurrences[0], false);
  assert.equal((await call(null, { as: other, get: { section: 'conduct', studentId: 'ana' } })).data.member.occurrences.length, 0);
  assert.equal((await call(null, { as: student, get: { section: 'directory' } })).status, 403);
  assert.equal((await call({ action: 'respond', id: 'three', studentId: 'other', response: 'Eu pedi autorização antes da atividade.' }, { as: student })).status, 200);

  rejectMail = true;
  const third = await call(confirm('three'));
  assert.equal(third.data.member.cases[0].status, 'open');
  assert.equal(third.data.mail.status, 'failed');
  assert.equal(store.items['students/ana'].status, 'active');
  await call(confirm('three'));
  assert.equal(requests.length, 3);
  rejectMail = false;
  store.items[root + '/mail/ana__three'].status = 'sending';
  const mailQuery = { section: 'mail', studentId: 'ana', id: 'three' };
  assert.equal((await call(null, { get: mailQuery })).data.mail.status, 'sending');
  const retryTime = new Date(now.getTime() + 120_000);
  assert.equal((await call(null, { get: mailQuery, clock: retryTime })).data.mail.status, 'queued');
  const retry = await call({ action: 'mail', id: 'three', studentId: 'ana' }, { clock: retryTime });
  assert.equal(retry.data.mail.status, 'sent');
  assert.deepEqual(requests[2], requests[3]);
  assert.equal((await call({ ...resolution('three'), reviewedBySchool: false })).status, 400);

  await call({ action: 'void', studentId: 'ana', id: 'three', reason: 'O fato foi conferido e anulado.' });
  assert.equal((await call(resolution('three'))).status, 409);
  await call({ ...incident('replacement'), time: '10:20' });
  await call(confirm('replacement'));
  const revisionDay = new Date('2027-02-25T14:00:00Z');
  const resolved = await call(resolution('replacement'), { clock: revisionDay });
  assert.equal(resolved.status, 200);
  assert.equal(store.items['students/ana'].status, 'inactive');
  assert.equal(store.items['students/nina'].status, 'active');
  assert.deepEqual(store.items[workspacePath].planningConfig.participantIds, ['other', 'nina']);
  assert.equal((await call({ action: 'help', message: 'Preciso de instrução.' }, { as: student })).status, 409);
  assert.equal((await call({ action: 'help', message: 'Preciso de instrução.' }, { as: other })).status, 200);
  await call({ action: 'answer-help', studentId: 'other', date, response: 'Confira o teste anterior.' });
  await call({ action: 'closing', delivered: 'Medi o robô.', learned: 'Entendi a posição do sensor.', next: 'Testar novamente.' }, { as: other });
  const day = await call(null, { get: { section: 'daily', date } });
  assert.equal(day.data.records[0].help.response, 'Confira o teste anterior.');
  assert.equal(day.data.records[0].closing.next, 'Testar novamente.');
  const week = { section: 'weekly-closings', date: '2027-02-15', studentId: 'ana' };
  const ownClosings = (await call(null, { as: other, get: week })).data.closings;
  assert.equal(ownClosings[0].closing.delivered, 'Medi o robô.');
  assert.equal('help' in ownClosings[0], false);
  assert.equal((await call(null, { as: student, get: week })).data.closings.length, 0);

  store.items['teamSeasons/' + season] = { managementProfile: profile, status: 'archived' };
  store.items[workspacePath].activeSeasonId = 'next';
  assert.equal((await call(null, { get: { section: 'conduct', studentId: 'ana' } })).data.member.cases.at(-1).status, 'removed');
  assert.equal((await call(null, { as: other, get: { section: 'conduct' } })).status, 409);
  assert.equal((await call(incident('read-only'))).status, 409);

  const backdated = inMemoryStore(initialState());
  const backdate = harness(backdated);
  for (const [id, occurredOn] of [['late-one', '2027-02-01'], ['late-two', '2027-02-02'], ['late-three', '2027-02-08']]) {
    await backdate(incident(id, occurredOn));
    await backdate(confirm(id));
  }
  const history = await backdate(null, { get: { section: 'conduct', studentId: 'ana' } });
  assert.equal(history.data.member.cases[0].through, '2027-02-08');
  assert.equal(backdated.items[root + '/members/ana'].cases[0].status, 'open');
}

async function checkDailyTrainingReviews() {
  const store = inMemoryStore(initialState());
  store.items[workspacePath].planningConfig.trainingDays = [1, 2, 3, 4, 5];
  store.items['students/other'].joinedAt = '2027-02-18T11:00:00Z';
  const call = harness(store);
  const clock = (day, time) => new Date(day + 'T' + time + ':00Z');
  const before = clock('2027-02-18', '12:29');
  const regular = clock('2027-02-18', '12:30');
  const late = clock('2027-02-19', '11:30');
  const queue = { section: 'training-daily-queue' };
  const grade = {
    action: 'training-day-grade', studentId: 'ana', date, decision: 'validated', checks: [],
    ratings: { research: 'missing', evidence: 'missing', practice: 'missing', explanation: 'missing' },
  };
  assert.equal(dailyReviewPhase(date, '2027-02-18', '09:29'), 'upcoming');
  assert.equal(dailyReviewPhase(date, '2027-02-18', '09:30'), 'open');
  assert.equal(dailyReviewPhase(date, '2027-02-18', '09:50'), 'pending');
  assert.equal(dailyReviewPhase(date, '2027-02-19', '08:30'), 'pending');
  const scheduled = (await call(null, { get: queue, clock: regular })).data.days;
  assert.equal(scheduled.find((item) => item.date === date).remaining, 1);
  assert.equal(scheduled.some((item) => item.date === '2027-02-14'), false);
  assert.equal((await call(null, { as: student, get: queue, clock: regular })).status, 403);
  assert.equal((await call(grade, { clock: before })).status, 409);
  assert.equal((await call(grade, { as: student, clock: regular })).status, 403);
  assert.equal((await call({ ...grade, studentId: 'other' }, { clock: regular })).status, 409);
  assert.equal((await call({ ...grade, date: '2027-02-18' }, { clock: regular })).status, 400);
  const zero = await call(grade, { clock: regular });
  assert.equal(zero.status, 200);
  assert.equal(zero.data.review.grade.xp, 0);
  assert.equal(zero.data.review.makeup, false);
  assert.equal((await call(null, { get: queue, clock: regular })).data.days.find((item) => item.date === date).remaining, 0);
  assert.equal((await call(grade, { clock: regular })).status, 200);
  const xpAfterZero = await call(null, { as: student, get: { section: 'xp' }, clock: regular });
  assert.equal(xpAfterZero.data.xp, 0);
  assert.deepEqual(xpAfterZero.data.records.map(({ amount }) => amount), [0]);
  assert.equal(xpAfterZero.data.records[0].rubric[0].level, 'Não demonstrou');
  assert.equal(xpAfterZero.data.records[0].rubric[0].label, 'Ponto de partida e objetivo');

  const olderGrade = {
    ...grade, date: '2027-02-16', checks: ['demonstrated'], question: 'Como conferiu a leitura do sensor?',
    ratings: { ...grade.ratings, evidence: 'expected', explanation: 'exceeded' },
  };
  store.items[root + '/trainingAssessments/' + olderGrade.date + '__ana'] = { presentation: { track: 'research' } };
  const results = await Promise.all([call(olderGrade, { clock: late }), call(olderGrade, { clock: late })]);
  assert.deepEqual(results.map(({ data }) => data.review.grade.xp), [17, 17]);
  assert.equal(results[0].data.review.makeup, true);
  assert.equal(store.items['students/ana'].xp, 17);
  assert.equal((await call({ ...olderGrade, checks: [] }, { clock: late })).status, 409);
  const personalQuery = { section: 'training-daily-review', date: olderGrade.date };
  const studentReview = (await call(null, { as: student, get: personalQuery, clock: late })).data.review;
  assert.equal(studentReview.grade.xp, 17);
  assert.equal(studentReview.grade.question, olderGrade.question);
  assert.equal(studentReview.grade.rubric, 'research');
  assert.equal((await call(null, { as: other, get: personalQuery, clock: late })).data.review, null);
  assert.equal((await call(null, { as: other, get: { ...personalQuery, studentId: 'ana' }, clock: late })).status, 403);
  const { data: personal } = await call(null, { as: student, get: { section: 'xp' }, clock: late });
  assert.deepEqual(personal.records.map(({ amount }) => amount), [17, 0]);
  assert.deepEqual(personal.records[0].rubric.map(({ xp }) => xp), [0, 5, 0, 10, 0, 2]);
  assert.equal(personal.records[0].rubric[2].label, 'Conclusão ou andamento da pesquisa');
  assert.equal('ranking' in personal, false);
}

async function checkTrainingAssessments() {
  const store = inMemoryStore(initialState());
  const call = harness(store);
  const clock = (time) => new Date(date + 'T' + time + ':00Z');
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
  const checkpoint = { action: 'training-evidence', date, block: 'first', id: 'receipt-1', activity: 'research', text: 'Comparei a página do fabricante com três leituras da bancada.', source: 'Manual do fabricante', photo };
  const presentation = { action: 'training-submit', date, id: 'submission-1', delivered: 'Testei três leituras do sensor.', learned: 'A bancada escura mudou a leitura.', next: 'Repetir com outra distância.' };
  const review = { action: 'training-review', date, studentId: 'ana', decision: 'validated', question: 'Por que a bancada escura mudou a leitura?', explanation: 'Mostrou como posicionou o sensor e comparou os valores.' };
  const nextMonday = new Date('2027-02-22T11:00:00Z');
  const section = { section: 'training-assessment' };
  assert.equal((await call({ ...checkpoint, at: '2027-02-17T11:15:00.000Z' }, { as: student, clock: clock('12:10') })).status, 409);
  assert.equal((await call({ ...checkpoint, source: '' }, { as: student, clock: clock('11:15') })).status, 400);
  assert.equal((await call({ ...checkpoint, photo: 'https://example.test/' }, { as: student, clock: clock('11:15') })).status, 400);
  const first = await call(checkpoint, { as: student, clock: clock('11:15') });
  assert.equal(first.status, 200);
  assert.equal(first.data.assessment.evidence.first.at, '2027-02-17T11:15:00.000Z');
  assert.equal(JSON.stringify(first.data).includes('data:image'), false);
  const retry = await call(checkpoint, { as: student, clock: clock('14:00') });
  assert.deepEqual(retry.data.assessment, first.data.assessment);
  assert.equal((await call(presentation, { as: student, clock: clock('14:10') })).status, 409);
  assert.equal((await call({ ...checkpoint, block: 'second', id: 'receipt-2', activity: 'practical', source: '' }, { as: student, clock: clock('13:15') })).status, 200);
  assert.equal((await call(presentation, { as: student, clock: clock('14:20') })).status, 409);
  assert.equal((await call({ ...presentation, track: 'practical' }, { as: student, clock: clock('14:10') })).status, 400);
  const submitted = await call(presentation, { as: student, clock: clock('14:10') });
  assert.equal(submitted.status, 200);
  assert.equal(submitted.data.assessment.presentation.track, undefined);
  assert.equal((await call({ action: 'training-presented', date, studentId: 'ana' }, { clock: clock('14:11') })).status, 200);
  assert.equal((await call(review, { clock: clock('14:15') })).status, 409);
  assert.equal((await call(review, { as: student, clock: nextMonday })).status, 403);
  const teamQueue = await call(null, { get: section, clock: nextMonday });
  assert.equal(teamQueue.data.previous.length, 1);
  assert.equal((await call(review, { clock: nextMonday })).status, 200);
  const reviewed = await call(null, { as: student, get: section, clock: nextMonday });
  assert.equal(reviewed.data.previous[0].review.decision, 'validated');
  assert.equal((await call(null, { as: other, get: section, clock: nextMonday })).data.previous.length, 0);
  const evidence = { section: 'training-photo', date, block: 'first', studentId: 'ana' };
  assert.equal((await call(null, { as: other, get: evidence })).status, 403);
  assert.equal((await call(null, { as: student, get: evidence })).data.photo, photo);

  assert.equal((await call(checkpoint, { as: other, clock: clock('11:15') })).status, 200);
  assert.equal((await call({ ...checkpoint, block: 'second', id: 'receipt-2' }, { as: other, clock: clock('13:15') })).status, 200);
  const research = {
    ...presentation, id: 'research-1', track: 'research', startingPoint: 'Como a luz pode alterar a leitura?',
    delivered: 'Consultei um manual e escrevi à professora.', learned: 'Aguardo uma sugestão.', next: 'Comparar a luz em duas bancadas.',
    contactStatus: 'sent', contactSummary: 'Perguntei como reduzir a interferência da luz.',
  };
  assert.equal((await call({ ...research, contactStatus: 'invalid' }, { as: other, clock: clock('14:10') })).status, 400);
  const submittedResearch = await call(research, { as: other, clock: clock('14:10') });
  assert.deepEqual(submittedResearch.data.assessment.presentation.contact, { status: 'sent', summary: research.contactSummary });
  assert.equal(submittedResearch.data.assessment.presentation.startingPoint, research.startingPoint);
  assert.deepEqual((await call(research, { as: other, clock: clock('14:25') })).data, submittedResearch.data);

  const weekly = { week: '2027-02-15', studentId: 'ana' };
  const advancedMonday = new Date('2027-03-01T11:00:00Z');
  const grade = {
    ...weekly, action: 'training-week-grade', decision: 'validated',
    ratings: { research: 'below', evidence: 'expected', practice: 'above', explanation: 'exceeded' },
    checks: ['demonstrated'], xp: 999, feedback: 'Explicou as diferenças e demonstrou o teste.',
  };
  assert.equal((await call(grade, { clock: clock('14:15') })).status, 400);
  assert.equal((await call(grade, { as: student, clock: nextMonday })).status, 403);
  const absent = await call({ ...weekly, action: 'training-week-absent' }, { clock: nextMonday });
  assert.equal(absent.data.review.status, 'absent');
  assert.equal((await call(grade, { clock: nextMonday })).status, 409);
  assert.equal(store.items['students/ana'].xp, undefined);
  const release = await call({ ...weekly, action: 'training-week-release' }, { clock: advancedMonday });
  assert.equal(release.data.review.status, 'released');
  assert.equal((await call(null, { as: student, get: section, clock: advancedMonday })).data.makeups[0].week, weekly.week);
  assert.deepEqual((await call(null, { as: other, get: section, clock: advancedMonday })).data.makeups, []);
  assert.equal((await call(null, { as: other, get: { ...section, studentId: 'ana' }, clock: advancedMonday })).status, 403);
  assert.equal((await call({ ...grade, ratings: { research: 'expected' } }, { clock: advancedMonday })).status, 400);
  const attempts = await Promise.all([call(grade, { clock: advancedMonday }), call(grade, { clock: advancedMonday })]);
  assert.deepEqual(attempts.map((attempt) => attempt.data.review.grade.xp), [26, 26]);
  assert.equal(store.items['students/ana'].xp, 26);
  assert.equal((await call({ ...grade, checks: [] }, { clock: advancedMonday })).status, 409);
  assert.deepEqual((await call(null, { as: student, get: section, clock: advancedMonday })).data.makeups, []);
  const savedWeek = await call(null, { as: student, get: { ...section, week: weekly.week }, clock: advancedMonday });
  assert.equal(savedWeek.data.reviews[0].grade.xp, 26);
  const ownXp = (await call(null, { as: student, get: { section: 'xp' } })).data;
  assert.equal(ownXp.xp, 26);
  assert.deepEqual(ownXp.records.map(({ source, amount }) => [source, amount]), [['training_review', 26]]);
  assert.equal('ranking' in ownXp, false);
  assert.equal((await call(null, { as: other, get: { section: 'xp' } })).data.records.length, 0);

  const pending = nextManagementProfile({ managementVersion: 1, startDatePending: true, startDate: '' }, season);
  store.items[workspacePath].managementProfile = pending;
  assert.deepEqual(activeManagementProfile(store.items[workspacePath]), pending);
  assert.equal((await call(checkpoint, { as: student, clock: clock('11:15') })).status, 409);
}
