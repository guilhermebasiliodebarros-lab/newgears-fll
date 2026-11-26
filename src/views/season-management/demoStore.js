import { dailyContent, emptyMemberManagement, managementContacts, managementEmail, memberConductView, occurrenceEmail, occurrenceRecipients, occurrenceWindow, updateConduct } from '../../utils/seasonManagement';
import { createBrowserStorage } from '../../utils/browserStorage';

export const DEMO_DAY = '2027-02-17';
export const DEMO_SEASON = { id: 'preparacao-2027', name: 'Preparação 2027', startDate: '2027-02-01' };
export const DEMO_WEEK = { id: 3, weekName: 'Semana 3' };
export const demoStorage = createBrowserStorage(() => window.sessionStorage);
const key = 'newgears-previa-temporada-v1';
const coach = { uid: 'tecnico-teste', name: 'Técnico de teste' };
const seed = () => ({
  scope: crypto.randomUUID(),
  students: [
    { id: 'ana', name: 'Ana Costa', turma: '8º A', station: 'Engenharia', status: 'active' }, { id: 'leo', name: 'Leo Santos', turma: '8º B', station: 'Inovação', status: 'active' },
    { id: 'bia', name: 'Bia Lima', turma: '7º A', station: 'Gestão', status: 'active' }, { id: 'nina', name: 'Nina Alves', turma: '7º B', status: 'inactive' },
  ],
  entries: [{ id: 'leitura', refPath: 'students/ana/logbook/leitura', studentName: 'Ana Costa', weekId: 3, weekName: 'Semana 3', date: '2027-02-16T13:30:00Z', text: 'O sensor deu leituras diferentes perto da janela. Amanhã vou comparar dez tentativas na mesma bancada. #sensor' }],
  events: [{ id: 'bancada', date: DEMO_DAY, time: '10:20', title: 'Revisão dos testes de bancada', type: 'Reuniao', location: 'Laboratório', author: coach.name, status: 'confirmado', priority: 'normal' }],
  tasks: [
    { id: 'teste-sensor', text: 'Validar a leitura do sensor de cor', participants: [{ id: 'ana', name: 'Ana Costa' }], dueDate: DEMO_DAY, status: 'doing', completionCriteria: 'Registrar 10 tentativas e comparar os resultados com o valor esperado.' },
    { id: 'chassi', text: 'Comparar duas montagens do chassi', participants: [{ id: 'leo', name: 'Leo Santos' }], dueDate: DEMO_DAY, status: 'review', completionCriteria: 'Salvar uma foto de cada montagem e a diferença de estabilidade.', evidence: 'A segunda montagem ficou estável em quatro de cinco testes.' },
    { id: 'inventario', text: 'Separar peças para os próximos testes', participants: [], dueDate: DEMO_DAY, status: 'todo', completionCriteria: 'Conferir as bandejas e anotar as peças faltantes.' },
  ],
  attendance: { presentIds: ['ana', 'leo'] },
  directory: { mailReady: true, contacts: managementContacts({ coachEmail: 'tecnico@example.test', managementEmails: ['gestao@example.test'], emailEnabled: true }), reserves: [{ studentId: 'nina', note: 'Acompanhou as oficinas de montagem e documentação.', ready: true }] },
  members: { ana: { ...emptyMemberManagement(), email: 'ana@example.test', occurrences: [
    { id: 'primeira', date: '2027-02-08', time: '08:20', rule: 'distraction', status: 'confirmed', facts: 'Abriu um jogo durante a programação após a atividade ser combinada.', followUp: 'Conversa individual e retomada da tarefa.', confirmation: { at: '2027-02-08T12:00:00Z' } },
    { id: 'segunda', date: '2027-02-12', time: '10:05', rule: 'interruption', status: 'confirmed', facts: 'Voltou a interromper a explicação do grupo depois da orientação.', followUp: 'Combinar os momentos de fala e fazer uma conferência no fim do treino.', confirmation: { at: '2027-02-12T13:20:00Z' } },
  ] } },
  days: {}, inbox: [], competition: { title: '', program: '', rules: '' }, activated: false,
});

function readInitial() {
  try {
    const value = JSON.parse(window.sessionStorage.getItem(key));
    if (value?.directory && value.students && value.tasks && value.members && value.inbox && value.days) {
      const defaults = seed();
      return { ...defaults, ...value, entries: value.entries ?? (value.activated ? [] : defaults.entries), events: value.events ?? (value.activated ? [] : defaults.events) };
    }
  } catch { /* Simulations can run with browser storage disabled. */ }
  return seed();
}

function assertDemoRole(technical, action) {
  const ownActions = ['respond', 'help', 'closing'];
  if (technical === ownActions.includes(action)) throw new Error('Esta ação pertence ao outro perfil.');
}

export function createDemoStore() {
  let state = readInitial();
  function save(next) {
    state = next;
    try { window.sessionStorage.setItem(key, JSON.stringify(state)); } catch { /* Keep the current tab usable. */ }
    return state;
  }
  save(state);

  function client(technical, currentStudentId, changed) {
    const matchedId = (request) => technical ? request.studentId : currentStudentId;
    const getMember = (id) => state.members[id] || emptyMemberManagement();
    const read = async (query) => {
      const studentId = matchedId(query);
      if (query.section === 'conduct') return { member: memberConductView(getMember(studentId), technical) };
      if (query.section === 'daily') return { records: Object.values(state.days).filter((item) => technical || item.studentId === studentId) };
      if (!technical) throw new Error('Esta consulta é exclusiva do técnico.');
      if (query.section === 'directory') return state.directory;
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
      const mail = { id: item.id, studentId, status: 'simulated', recipients: occurrenceRecipients(contacts, member.email), message: occurrenceEmail(item, window, openedReview) };
      draft.inbox.unshift(mail);
      return mail;
    }

    const write = async (input) => {
      assertDemoRole(technical, input.action);
      const draft = structuredClone(state);
      const studentId = matchedId(input);
      const person = draft.students.find((item) => item.id === studentId);
      const member = getMember(studentId);
      const now = DEMO_DAY + 'T13:30:00Z';
      let response;
      if (input.action === 'save-contacts') {
        draft.directory.contacts = managementContacts(input);
        response = { directory: draft.directory };
      } else if (input.action === 'reserve') {
        if (!person || person.status !== 'inactive') throw new Error('Escolha um suplente entre os cadastros inativos.');
        draft.directory.reserves = draft.directory.reserves.filter((item) => item.studentId !== studentId);
        if (!input.remove) draft.directory.reserves.push({ studentId, note: input.note, ready: input.ready });
        response = { directory: draft.directory };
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
        if (result.confirmed) response.mail = writeMail(draft, result.confirmed, studentId, result.member, result.openedReview);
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
        if (path === 'settings/workspace_season') return { activeSeasonId: DEMO_SEASON.id };
        const [group, id] = path.split('/');
        const item = collections[group]?.find((row) => row.id === id);
        return group === 'tasks' && item ? { ...item, seasonId: DEMO_SEASON.id } : item ?? documents[path];
      };
      const result = await work({
        get: async (path) => { const value = read(path); return { exists: () => Boolean(value), data: () => value }; },
        update(path, patch) {
          const [group, id] = path.split('/');
          const item = collections[group]?.find((row) => row.id === id);
          if (!item) throw new Error('O registro de teste mudou. Atualize o quadro.');
          Object.assign(item, patch);
        },
        set(path, value) { documents[path] = value; },
      });
      if (state !== original) throw new Error('Os dados de teste mudaram. Tente novamente.');
      changed(save(draft));
      return result;
    }
    return {
      doc: (_db, ...parts) => parts.join('/'),
      runTransaction(_db, work) {
        const next = pending.then(() => execute(work));
        pending = next.catch(() => {});
        return next;
      },
    };
  }
  return { snapshot: () => state, save, reset: () => save(seed()), client, taskStore };
}
