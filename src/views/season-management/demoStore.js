import { addCalendarDays, dailyContent, emptyMemberManagement, managementEmail, managementEmailList, memberConductView, occurrenceEmail, occurrenceRecipients, occurrenceWindow, teamDay, updateConduct } from '../../utils/seasonManagement';
import { assessmentKey, assessmentPeriod, mondayOf, onAssessmentDay, TRAINING_COACH_ACTIONS, TRAINING_STUDENT_ACTIONS, updateTrainingAssessment } from '../../utils/trainingAssessment';
import { validDate } from '../../utils/teamProcesses';
import { xpRanking, xpStatement } from '../../utils/seasonXp';
import { dailyRubricFor, updateWeeklyReview, weeklyReviewKey, trainingReviewXp, WEEKLY_REVIEW_ACTIONS } from '../../utils/trainingReview';
import { assertDailyReviewDate, dailyReviewQueue, finalizeDailyReview } from '../../utils/dailyTrainingReview';
import { browserStorage, createBrowserStorage } from '../../utils/browserStorage';

export const DEMO_DAY = '2027-02-17';
export const DEMO_SEASON = { id: 'preparacao-2027', name: 'Preparação 2027', startDate: '2027-02-01' };
export const DEMO_WEEK = { id: 3, weekName: 'Semana 3' };
export const DEMO_REVIEW_STUDENT = { id: 'alex-teste', name: 'Alex de Teste', xp: 0, station: 'Engenharia', status: 'active' };
export const demoStorage = createBrowserStorage(() => window.sessionStorage);
const key = 'newgears-previa-temporada-v1';
const managementDraftKey = 'newgears-previa-2027-emails-da-gestao';
const coach = { uid: 'tecnico-teste', name: 'Técnico de teste' };
const sampleReviewDates = ['2027-02-15', '2027-02-16'];
export const demoTrainingTimes = [
  [DEMO_DAY + 'T11:15:00Z', '08h15 · primeiro registro'],
  [DEMO_DAY + 'T12:10:00Z', '09h10 · pausa'],
  [DEMO_DAY + 'T12:40:00Z', '09h40 · avaliação de ontem'],
  [DEMO_DAY + 'T12:55:00Z', '09h55 · avaliação pendente'],
  [DEMO_DAY + 'T13:15:00Z', '10h15 · segundo registro'],
  [DEMO_DAY + 'T14:10:00Z', '11h10 · apresentação'],
  [addCalendarDays(mondayOf(DEMO_DAY), 7) + 'T10:00:00Z', 'Segunda seguinte · revisão'],
];
const assessmentClock = (value) => {
  const instant = new Date(value);
  return Number.isFinite(instant.getTime()) ? instant.toISOString() : DEMO_DAY + 'T12:10:00Z';
};
function sampleAssessments() {
  const records = sampleReviewDates.map((date) => {
    const id = assessmentKey(date, DEMO_REVIEW_STUDENT.id);
    return [id, {
      id, date, studentId: DEMO_REVIEW_STUDENT.id, studentName: DEMO_REVIEW_STUDENT.name,
      evidence: {}, presentedAt: date + 'T14:15:00Z',
      presentation: { id: 'apresentacao-de-teste', at: date + 'T14:10:00Z', track: 'practical',
        startingPoint: 'O sensor estava no primeiro suporte e ainda não tínhamos uma medida de referência.',
        delivered: 'Comparei leituras em duas posições do sensor.',
        learned: 'A luz ambiente afetou a leitura. Conferi no manual e repeti cinco vezes na mesma bancada.',
        next: 'Testar a montagem sob a mesma luz com outra distância.' },
    }];
  });
  const date = sampleReviewDates[1];
  const id = assessmentKey(date, 'ana');
  records.push([id, {
    id, date, studentId: 'ana', studentName: 'Ana Costa', evidence: {}, presentedAt: date + 'T14:15:00Z',
    presentation: { id: 'apresentacao-pesquisa-de-teste', at: date + 'T14:10:00Z', track: 'research',
      startingPoint: 'Como medir se uma roda está patinando no tapete?',
      delivered: 'Li um guia sobre atrito e enviei uma pergunta à professora de física.',
      learned: 'O guia apresenta a diferença entre aderência e deslizamento. Aguardo uma sugestão de medição.',
      contact: { status: 'sent', summary: 'Perguntei se dava para comparar a distância percorrida com o número de voltas da roda.' },
      next: 'Resumir o guia no Diário e preparar uma comparação para discutir com a equipe.' },
  }]);
  return Object.fromEntries(records);
}

const seed = (trainingScenario) => ({
  scope: crypto.randomUUID(),
  students: [
    { id: 'ana', name: 'Ana Costa', xp: 980, turma: '8º A', station: 'Engenharia', status: 'active' }, { id: 'leo', name: 'Leo Santos', xp: 1320, turma: '8º B', station: 'Inovação', status: 'active' },
    { id: 'bia', name: 'Bia Lima', xp: 680, turma: '7º A', station: 'Gestão', status: 'active' }, { id: 'nina', name: 'Nina Alves', turma: '7º B', status: 'inactive' },
    ...(trainingScenario ? [{ ...DEMO_REVIEW_STUDENT }] : []),
  ],
  entries: [{ id: 'leitura', refPath: 'students/ana/logbook/leitura', studentName: 'Ana Costa', weekId: 3, weekName: 'Semana 3', date: '2027-02-16T13:30:00Z', text: 'O sensor deu leituras diferentes perto da janela. Amanhã vou comparar dez tentativas na mesma bancada. #sensor' }],
  events: [
    { id: 'bancada', date: DEMO_DAY, time: '10:20', title: 'Revisão dos testes de bancada', type: 'Reuniao', location: 'Laboratório', author: coach.name, status: 'confirmado', priority: 'normal' },
    ...(trainingScenario ? [{ id: 'marco-ensaios', date: '2027-02-26', time: '10:40', title: 'Fechar montagem e materiais para liberar os ensaios',
      type: 'Prazo', location: 'Laboratório', author: coach.name, status: 'confirmado', priority: 'alta' }] : []),
  ],
  tasks: [
    { id: 'teste-sensor', text: 'Validar a leitura do sensor de cor', participants: [{ id: 'ana', name: 'Ana Costa' }], dueDate: DEMO_DAY, status: 'doing', completionCriteria: 'Registrar 10 tentativas e comparar os resultados com o valor esperado.' },
    { id: 'chassi', text: 'Comparar duas montagens do chassi', participants: [{ id: 'leo', name: 'Leo Santos' }], dueDate: DEMO_DAY, status: 'review', completionCriteria: 'Salvar uma foto de cada montagem e a diferença de estabilidade.', evidence: 'A segunda montagem ficou estável em quatro de cinco testes.' },
    { id: 'inventario', text: 'Separar peças para os próximos testes', participants: [], status: 'todo',
      ...(trainingScenario ? {} : { dueDate: DEMO_DAY, completionCriteria: 'Conferir as bandejas e anotar as peças faltantes.' }) },
    ...(trainingScenario ? [{
      id: 'prazo-de-teste', text: 'Conferir a calibração do sensor', participants: [{ id: DEMO_REVIEW_STUDENT.id, name: DEMO_REVIEW_STUDENT.name }],
      dueDate: DEMO_DAY, dueTime: '09:15', status: 'doing', completionCriteria: 'Registrar cinco leituras e conferir a variação.',
    }] : []),
  ],
  attendance: { presentIds: ['ana', 'leo'] },
  directory: { mailReady: true, contacts: { coachEmail: 'tecnico@example.test', managementEmails: [], emailEnabled: true }, reserves: [{ studentId: 'nina', note: 'Acompanhou as oficinas de montagem e documentação.', ready: true }] },
  members: { ana: { ...emptyMemberManagement(), email: 'ana@example.test', occurrences: [
    { id: 'primeira', date: '2027-02-08', time: '08:20', rule: 'distraction', status: 'confirmed', facts: 'Abriu um jogo durante a programação após a atividade ser combinada.', followUp: 'Conversa individual e retomada da tarefa.', confirmation: { at: '2027-02-08T12:00:00Z' } },
    { id: 'segunda', date: '2027-02-12', time: '10:05', rule: 'interruption', status: 'confirmed', facts: 'Voltou a interromper a explicação do grupo depois da orientação.', followUp: 'Combinar os momentos de fala e fazer uma conferência no fim do treino.', confirmation: { at: '2027-02-12T13:20:00Z' } },
  ] } },
  taskDocuments: Object.fromEntries([['ana', 980], ['leo', 1320], ['bia', 680]].map(([studentId, amount]) => [
    'xpRecords/inicial-' + studentId, { studentId, amount, source: 'initial', sourceLabel: 'Saldo de demonstração', seasonId: DEMO_SEASON.id, createdAt: '2027-02-01T10:00:00Z' },
  ])),
  days: {}, trainingReviews: {}, trainingReviewDays: {}, trainingPhotos: {}, inbox: [], competition: { title: '', program: '', rules: '' }, activated: false,
  trainingAssessments: trainingScenario ? sampleAssessments() : {},
});

function readInitial(storageKey, trainingScenario) {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(storageKey));
    if (value?.directory && value.students && value.tasks && value.members && value.inbox && value.days) {
      const defaults = seed(trainingScenario);
      const students = value.students.map((person) => {
        if (value.activated || person.xp !== undefined) return person;
        const sample = defaults.students.find((item) => item.id === person.id);
        return sample?.xp ? { ...person, xp: sample.xp } : person;
      });
      const sampleStatements = value.activated ? {} : defaults.taskDocuments;
      const sampleTraining = value.activated ? {} : defaults.trainingAssessments;
      const trainingAssessments = { ...sampleTraining, ...value.trainingAssessments };
      for (const [id, example] of Object.entries(sampleTraining)) {
        const saved = trainingAssessments[id];
        if (saved?.presentation?.id === 'apresentacao-de-teste' && !saved.presentation.track) {
          trainingAssessments[id] = { ...saved, presentation: { ...saved.presentation, track: example.presentation.track, startingPoint: example.presentation.startingPoint } };
        }
      }
      return { ...defaults, ...value, students, taskDocuments: { ...sampleStatements, ...value.taskDocuments }, trainingAssessments,
        entries: value.entries ?? (value.activated ? [] : defaults.entries), events: value.events ?? (value.activated ? [] : defaults.events) };
    }
  } catch { /* Simulations can run with browser storage disabled. */ }
  return seed(trainingScenario);
}

function assertDemoRole(technical, action) {
  const ownActions = ['respond', 'help', 'closing', ...TRAINING_STUDENT_ACTIONS];
  if (technical === ownActions.includes(action)) throw new Error('Esta ação pertence ao outro perfil.');
}

const managementReleased = ({ activated, archive }) => activated === true && Boolean(archive);
const directoryView = (model) => ({ ...model.directory, managementReleased: managementReleased(model) });

function withManagementDraft(model, draftKey) {
  const { directory } = model;
  const stored = browserStorage.getItem(draftKey);
  let managementEmails = [];
  try {
    managementEmails = managementEmailList(stored === null
      ? directory.contacts.managementEmails?.filter((email) => email !== 'gestao@example.test')
      : JSON.parse(stored));
  } catch { /* An invalid saved draft can be replaced from the form. */ }
  return { ...model, directory: { ...directory, contacts: { ...directory.contacts, managementEmails } } };
}

export function createDemoStore(trainingScenario = false) {
  const assessmentPlanning = { trainingDays: trainingScenario ? [1, 2, 3, 4, 5] : [1, 3] };
  const dailyStart = trainingScenario ? sampleReviewDates[1] : DEMO_SEASON.startDate;
  const storageKey = trainingScenario ? key + '-avaliacao' : key;
  const draftKey = trainingScenario ? managementDraftKey + '-avaliacao' : managementDraftKey;
  let state = readInitial(storageKey, trainingScenario);
  function save(next) {
    state = withManagementDraft(next, draftKey);
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep the current tab usable. */ }
    return state;
  }
  save(state);

  function client(technical, currentStudentId, changed) {
    const matchedId = (request) => technical ? request.studentId : currentStudentId;
    const getMember = (id) => state.members[id] || emptyMemberManagement();
    const read = async (query) => {
      const studentId = matchedId(query);
      if (query.section === 'training-photo') {
        if (!technical && query.studentId && query.studentId !== studentId) throw new Error('Esta avaliação pertence a outro aluno.');
        const photo = state.trainingPhotos[assessmentKey(query.date, studentId) + '/' + query.block];
        if (!photo) throw new Error('A foto não foi encontrada.');
        return { photo };
      }
      if (query.section === 'training-daily-queue') {
        if (!technical) throw new Error('A fila de avaliações é exclusiva do técnico.');
        const today = teamDay(new Date(assessmentClock(query.simulation)));
        return { days: dailyReviewQueue({
          students: state.students, dayReviews: Object.values(state.trainingReviewDays),
          today, startDate: dailyStart, planning: assessmentPlanning,
        }) };
      }
      if (query.section === 'training-daily-review') {
        if (!technical && query.studentId && query.studentId !== studentId) throw new Error('Esta avaliação pertence a outro aluno.');
        const reviews = state.trainingReviewDays[query.date]?.reviews || {};
        if (!technical) return { review: reviews[studentId] || null };
        return {
          records: Object.values(state.trainingAssessments).filter((item) => item.date === query.date),
          reviews: Object.values(reviews),
        };
      }
      if (query.section === 'training-assessment') {
        if (!technical && query.studentId && query.studentId !== studentId) throw new Error('Esta avaliação pertence a outro aluno.');
        const now = assessmentClock(query.simulation);
        const today = teamDay(new Date(now));
        const period = assessmentPeriod(today, DEMO_SEASON.startDate, query.week);
        const records = Object.values(state.trainingAssessments).filter((item) => technical || item.studentId === studentId);
        const reviews = Object.values(state.trainingReviews).filter((item) => technical || item.studentId === studentId);
        return { now, today, scheduled: onAssessmentDay(today, DEMO_SEASON.startDate, assessmentPlanning), week: period.start, end: period.end,
          current: records.filter((item) => item.date === today),
          previous: records.filter((item) => period.dates.includes(item.date) && item.presentation),
          reviews: reviews.filter((item) => item.week === period.start), makeups: reviews.filter((item) => item.makeupStudentId) };
      }
      if (query.section === 'xp') {
        if (!technical && query.studentId && query.studentId !== studentId) throw new Error('O extrato de XP é individual.');
        const entries = Object.entries(state.taskDocuments).filter(([path]) => path.startsWith('xpRecords/'))
          .map(([path, entry]) => ({ ...entry, id: path.split('/')[1] }));
        const ranking = technical ? xpRanking(state.students) : undefined;
        const selected = studentId || ranking?.[0]?.id;
        const person = state.students.find((entry) => entry.id === selected);
        return { ...(technical && { ranking }), xp: person?.xp || 0, records: xpStatement(entries, selected, DEMO_SEASON.id, technical) };
      }
      if (query.section === 'conduct') return { member: memberConductView(getMember(studentId), technical) };
      if (query.section === 'daily') return { records: Object.values(state.days).filter((item) => technical || item.studentId === studentId) };
      if (!technical) throw new Error('Esta consulta é exclusiva do técnico.');
      if (query.section === 'directory') return directoryView(withManagementDraft(state, draftKey));
      if (query.section === 'mail') return { mail: state.inbox.find((item) => item.id === query.id && item.studentId === studentId) || { status: state.directory.contacts.emailEnabled ? 'not-sent' : 'disabled' } };
      if (query.section === 'summary') return { members: Object.entries(state.members).map(([id, item]) => ({ id, count: occurrenceWindow(item.occurrences, DEMO_DAY).count, pending: item.occurrences.filter((entry) => entry.status === 'pending').length, open: item.cases.some((entry) => entry.status === 'open') })) };
      throw new Error('Consulta de teste indisponível.');
    };

    function writeMail(draft, item, studentId, member, openedReview) {
      const contacts = draft.directory.contacts;
      if (!contacts.emailEnabled) return { status: 'disabled' };
      if (!member.email) return { status: 'missing-student' };
      const previous = draft.inbox.find((letter) => letter.id === item.id && letter.studentId === studentId);
      if (previous) return previous;
      const window = occurrenceWindow(member.occurrences, DEMO_DAY);
      const recipients = occurrenceRecipients({ ...contacts, managementEmails: managementReleased(draft) ? contacts.managementEmails : [] }, member.email);
      const mail = { id: item.id, studentId, status: 'simulated', recipients, message: occurrenceEmail(item, window, openedReview) };
      draft.inbox.unshift(mail);
      return mail;
    }

    function awardReview(draft, review, person, now) {
      const { recordId, entry, xp } = trainingReviewXp(review, person, { seasonId: DEMO_SEASON.id, actor: coach.name, now });
      draft.taskDocuments['xpRecords/' + recordId] = entry;
      person.xp = xp;
    }

    const write = async (input) => {
      assertDemoRole(technical, input.action);
      const draft = structuredClone(withManagementDraft(state, draftKey));
      const studentId = matchedId(input);
      const person = draft.students.find((item) => item.id === studentId);
      if (input.action === 'training-day-grade') {
        const now = assessmentClock(input.simulation);
        const today = teamDay(new Date(now));
        const date = input.date;
        const savedDay = draft.trainingReviewDays[date];
        assertDailyReviewDate(date, { today, startDate: dailyStart, planning: assessmentPlanning, savedDay });
        if (!person || person.status === 'inactive') throw new Error('Selecione um aluno ativo para a avaliação.');
        const presentation = draft.trainingAssessments[assessmentKey(date, studentId)]?.presentation;
        const result = finalizeDailyReview(savedDay, input, { student: person, date, today, now, rubric: dailyRubricFor(presentation) });
        if (result.changed) {
          awardReview(draft, result.review, person, now);
          draft.trainingReviewDays[date] = result.day;
          changed(save(draft));
        }
        return { review: result.review };
      }
      if (WEEKLY_REVIEW_ACTIONS.includes(input.action)) {
        const now = assessmentClock(input.simulation);
        const period = assessmentPeriod(teamDay(new Date(now)), DEMO_SEASON.startDate, input.week);
        if (!person || person.status === 'inactive' || !period.dates.length) throw new Error('Confira o aluno ativo e a semana da avaliação.');
        const id = weeklyReviewKey(period.start, studentId);
        const hasPresentation = period.dates.some((day) => draft.trainingAssessments[assessmentKey(day, studentId)]?.presentation);
        const result = updateWeeklyReview(draft.trainingReviews[id], input, { week: period.start, person, now, hasPresentation });
        if (result.award) awardReview(draft, result.review, person, now);
        if (result.changed) {
          draft.trainingReviews[id] = result.review;
          changed(save(draft));
        }
        return { review: result.review };
      }
      if (TRAINING_STUDENT_ACTIONS.includes(input.action) || TRAINING_COACH_ACTIONS.includes(input.action)) {
        const now = assessmentClock(input.simulation);
        const today = teamDay(new Date(now));
        const date = input.date;
        if (!person || !validDate(date) || date < DEMO_SEASON.startDate || date > today || (!technical && date !== today)) throw new Error('Confira o aluno e a data do treino.');
        const key = assessmentKey(date, studentId);
        const result = updateTrainingAssessment(draft.trainingAssessments[key], input, {
          date, today, now, technical, person, startDate: DEMO_SEASON.startDate, planning: assessmentPlanning,
        });
        if (result.changed) draft.trainingAssessments[key] = result.record;
        if (result.photo) draft.trainingPhotos[key + '/' + input.block] = result.photo;
        changed(save(draft));
        return { assessment: result.record };
      }
      const member = getMember(studentId);
      const now = DEMO_DAY + 'T13:30:00Z';
      let response;
      if (input.action === 'save-management-contacts') {
        const managementEmails = managementEmailList(input.managementEmails);
        browserStorage.setItem(draftKey, JSON.stringify(managementEmails));
        draft.directory.contacts.managementEmails = managementEmails;
        response = { directory: directoryView(draft) };
      } else if (input.action === 'save-contacts') {
        const coachEmail = managementEmail(input.coachEmail);
        const emailEnabled = input.emailEnabled === true;
        if (emailEnabled && !coachEmail) throw new Error('Informe o e-mail do técnico para simular os avisos.');
        draft.directory.contacts = { ...draft.directory.contacts, coachEmail, emailEnabled };
        response = { directory: directoryView(draft) };
      } else if (input.action === 'reserve') {
        if (!person || person.status !== 'inactive') throw new Error('Escolha um suplente entre os cadastros inativos.');
        draft.directory.reserves = draft.directory.reserves.filter((item) => item.studentId !== studentId);
        if (!input.remove) draft.directory.reserves.push({ studentId, note: input.note, ready: input.ready });
        response = { directory: directoryView(draft) };
      } else if (input.action === 'student-email') {
        const updated = { ...member, email: managementEmail(input.email) };
        draft.members[studentId] = updated;
        response = { member: memberConductView(updated, true) };
      } else if (['help', 'answer-help', 'closing'].includes(input.action)) {
        const day = draft.days[studentId] || { studentId, studentName: person.name, date: DEMO_DAY };
        if (input.action === 'answer-help') day.help = { ...day.help, response: input.response, answeredAt: now };
        else day[input.action] = { ...dailyContent(input.action, input), at: now };
        draft.days[studentId] = day;
        response = { day };
      } else if (input.action === 'mail') {
        const item = member.occurrences.find((entry) => entry.id === input.id && entry.status === 'confirmed');
        if (!item) throw new Error('Confirme a ocorrência antes de preparar o aviso.');
        response = { mail: writeMail(draft, item, studentId, member, member.cases.some((entry) => entry.id === item.id)) };
      } else {
        const result = updateConduct(member, input, { actor: technical ? coach : { uid: person.id, name: person.name }, today: DEMO_DAY, now, startDate: DEMO_SEASON.startDate });
        draft.members[studentId] = result.member;
        response = { member: memberConductView(result.member, technical) };
        if (result.removed) {
          person.status = 'inactive';
          if (result.replacementId) {
            draft.students.find((item) => item.id === result.replacementId).status = 'active';
            draft.directory.reserves = draft.directory.reserves.filter((item) => item.studentId !== result.replacementId);
          }
        }
        if (result.confirmed) {
          response.mail = writeMail(draft, result.confirmed, studentId, result.member, result.openedReview);
          const window = occurrenceWindow(result.member.occurrences, DEMO_DAY);
          // Only dates and totals cross the boundary of the simulated workspace.
          response.trial = { date: result.confirmed.date, through: DEMO_DAY, first: window.entries[0]?.date || '', count: window.count, openedReview: result.openedReview };
        }
      }
      changed(save(draft));
      return response;
    };
    return { read, write };
  }
  // The same task services used on the live board run against this tab's data in the preview.
  function taskStore(changed) {
    let pending = Promise.resolve();
    async function execute(work) {
      const original = state;
      const draft = structuredClone(original);
      const collections = { students: draft.students, tasks: draft.tasks };
      const documents = draft.taskDocuments ||= {};
      const read = (path) => {
        if (path === 'settings/workspace_season') return { activeSeasonId: DEMO_SEASON.id, managementProfile: { version: 1, seasonId: DEMO_SEASON.id, startDate: DEMO_SEASON.startDate } };
        const [group, id] = path.split('/');
        const item = collections[group]?.find((row) => row.id === id);
        return group === 'tasks' && item ? { ...item, seasonId: DEMO_SEASON.id } : item ?? documents[path];
      };
      const result = await work({
        get: async ({ path }) => { const value = read(path); return { exists: () => Boolean(value), data: () => value }; },
        update({ path }, patch) {
          const [group, id] = path.split('/');
          const item = collections[group]?.find((row) => row.id === id) || documents[path];
          if (!item) throw new Error('O registro de teste mudou. Atualize o quadro.');
          Object.assign(item, patch);
        },
        set({ path }, value) {
          documents[path] = path.startsWith('xpRecords/') ? { ...value, createdAt: DEMO_DAY + value.createdAt.slice(10) } : value;
        },
      });
      if (state !== original) throw new Error('Os dados de teste mudaram. Tente novamente.');
      changed(save(draft));
      return result;
    }
    return {
      doc: (_db, ...parts) => ({ path: parts.join('/'), id: parts.at(-1) }),
      runTransaction(_db, work) {
        const next = pending.then(() => execute(work));
        pending = next.catch(() => {});
        return next;
      },
    };
  }
  return { snapshot: () => state, save, reset: () => save(seed(trainingScenario)), client, taskStore };
}
