import { ApiError, authenticate } from '../reports/firebase.js';
import { validDate } from '../../src/utils/teamProcesses.js';
import { xpRanking, xpStatement } from '../../src/utils/seasonXp.js';
import { TRAINING_COACH_ACTIONS, TRAINING_PHOTO_MAX, TRAINING_STUDENT_ACTIONS } from '../../src/utils/trainingAssessment.js';
import { WEEKLY_REVIEW_ACTIONS } from '../../src/utils/trainingReview.js';
import { readDailyReview, readTrainingAssessment, saveDailyReview, saveTrainingAssessment, saveWeeklyReview } from './training.js';
import {
  activeManagementProfile, addCalendarDays, dailyContent, emptyMemberManagement, isManagementId, managementContacts, managementEmail,
  managementText, ManagementError, memberConductView, occurrenceWindow, teamDay, updateConduct,
} from '../../src/utils/seasonManagement.js';
import { managementFirestore } from './firestore.js';
import { deliverOccurrenceMail, mailReady, newOccurrenceMail, occurrenceMailView } from './mail.js';

const workspacePath = 'settings/workspace_season';
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
const adminActions = new Set(['record', 'confirm', 'void', 'resolve', 'save-contacts', 'student-email', 'reserve', 'mail', 'answer-help', 'training-day-grade', ...TRAINING_COACH_ACTIONS, ...WEEKLY_REVIEW_ACTIONS]);
const studentActions = new Set(['help', 'closing', 'respond', ...TRAINING_STUDENT_ACTIONS]);
const trainingActions = new Set([...TRAINING_COACH_ACTIONS, ...TRAINING_STUDENT_ACTIONS]);
const cleanDay = (record) => {
  if (!record) return null;
  const { id, studentId, studentName, date, help, closing } = record;
  return { id, studentId, studentName, date, help: help || null, closing: closing || null };
};

function assertId(id) {
  if (!isManagementId(id)) throw new ManagementError('Confira o identificador solicitado.');
  return id;
}

async function assertSeason(store, season, archived = false) {
  const workspace = await store.get(workspacePath);
  const profile = activeManagementProfile(workspace);
  if (profile?.seasonId === season) {
    if (workspace.transitionLock && !archived) throw new ManagementError('Aguarde o encerramento da temporada.', 409);
    return { profile, workspace };
  }
  if (archived) {
    const record = await store.get('teamSeasons/' + season);
    const archivedProfile = activeManagementProfile({ activeSeasonId: season, managementProfile: record?.managementProfile });
    if (record?.status === 'archived' && archivedProfile) return { profile: archivedProfile, workspace: null };
  }
  throw new ManagementError('A gestão da equipe estará disponível após a ativação da nova temporada.', 409);
}

async function readInput(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/json')) throw new ManagementError('Formato de solicitação inválido.', 415);
  const max = TRAINING_PHOTO_MAX + 8192;
  if (Number(request.headers.get('Content-Length')) > max) throw new ManagementError('Solicitação muito longa.', 413);
  const reader = request.body?.getReader();
  if (!reader) throw new ManagementError('Solicitação inválida.');
  const decoder = new TextDecoder();
  let text = '';
  let bytes = 0;
  for (let item = await reader.read(); !item.done; item = await reader.read()) {
    bytes += item.value.byteLength;
    if (bytes > max) {
      await reader.cancel().catch(() => {});
      throw new ManagementError('Solicitação muito longa.', 413);
    }
    text += decoder.decode(item.value, { stream: true });
  }
  text += decoder.decode();
  let input;
  try {
    input = JSON.parse(text);
  } catch { /* Handled below. */ }
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ManagementError('Solicitação inválida.');
  if (bytes > 8192 && input.action !== 'training-evidence') throw new ManagementError('Solicitação muito longa.', 413);
  return input;
}

function staffDirectory(root, settings, env) {
  return { contacts: managementContacts(settings || {}), reserves: settings?.reserves || [], mailReady: mailReady(env), season: root.split('/').at(-1) };
}

async function readManagement({ target, store, root, technical, user, today, env, profile, workspace, now }) {
  const section = target.get('section');
  if (['training-daily-queue', 'training-daily-review'].includes(section)) {
    return readDailyReview({ target, store, root, technical, user, today, profile, workspace });
  }
  if (['training-assessment', 'training-photo'].includes(section)) {
    return readTrainingAssessment({ target, store, root, technical, user, today, profile, workspace, now });
  }
  if (section === 'xp') {
    if (technical && (!env.TEAM_XP_COACH_UID || user.uid !== env.TEAM_XP_COACH_UID)) {
      throw new ManagementError('A classificação é privada. Confira a conta do técnico responsável no Cloudflare.', 403);
    }
    if (!technical && target.get('studentId') && target.get('studentId') !== user.studentId) {
      throw new ManagementError('O extrato de XP é individual.', 403);
    }
    if (workspace?.activeSeasonId !== profile.seasonId) throw new ManagementError('Abra a temporada atual para consultar o XP.', 409);
    const ranking = technical ? xpRanking(await store.list('students')) : undefined;
    const studentId = technical ? target.get('studentId') || ranking[0]?.id : user.studentId;
    if (!studentId && technical) return { ranking, records: [] };
    const student = technical ? ranking.find((entry) => entry.id === studentId) : await store.get('students/' + assertId(studentId));
    if (!student) throw new ManagementError('Confira o integrante selecionado.', 404);
    const entries = await store.xpHistory(studentId, profile.seasonId);
    return { ranking, xp: Number(student.xp) || 0, records: xpStatement(entries, studentId, profile.seasonId, technical) };
  }
  if (section === 'directory' && technical) return staffDirectory(root, await store.get(root), env);
  if (section === 'summary' && technical) {
    const entries = await store.list(root + '/members');
    return { members: entries.map((member) => ({
      id: member.id,
      count: occurrenceWindow(member.occurrences || [], today).count,
      pending: (member.occurrences || []).filter((item) => item.status === 'pending').length,
      open: (member.cases || []).some((item) => item.status === 'open'),
    })) };
  }
  if (section === 'daily') {
    const date = target.get('date') || today;
    if (!validDate(date) || date > today) throw new ManagementError('Confira a data do treino.');
    if (technical) return { records: (await store.byDay(root, date)).map(cleanDay) };
    const record = await store.get(root + '/days/' + date + '__' + assertId(user.studentId));
    return { records: record ? [cleanDay(record)] : [] };
  }
  if (section === 'weekly-closings' && !technical) {
    const firstDay = target.get('date');
    if (!validDate(firstDay) || new Date(firstDay + 'T12:00:00Z').getUTCDay() !== 1) throw new ManagementError('Selecione uma semana válida.');
    const studentId = assertId(user.studentId);
    const dates = Array.from({ length: 7 }, (_, offset) => addCalendarDays(firstDay, offset))
      .filter((day) => day >= profile.startDate && day <= today);
    const records = [];
    for (let offset = 0; offset < dates.length; offset += 4) {
      records.push(...await Promise.all(dates.slice(offset, offset + 4).map((day) => store.get(root + '/days/' + day + '__' + studentId))));
    }
    return { closings: records.filter((item) => item?.closing).map(({ date, closing }) => ({ date, closing })) };
  }
  if (section === 'conduct' || (section === 'mail' && technical)) {
    const studentId = assertId(technical ? target.get('studentId') : user.studentId);
    const member = await store.get(root + '/members/' + studentId) || emptyMemberManagement();
    if (section === 'mail') {
      const id = assertId(target.get('id'));
      if (!member.occurrences.some((item) => item.id === id)) throw new ManagementError('Ocorrência não encontrada.', 404);
      const [job, settings] = await Promise.all([store.get(root + '/mail/' + studentId + '__' + id), store.get(root)]);
      return { mail: occurrenceMailView(job, env, settings, member, Date.parse(now)) };
    }
    return { member: memberConductView(member, technical) };
  }
  throw new ManagementError('Consulta indisponível para este perfil.', 403);
}

const studentRecord = async (tx, id, active = false) => {
  const student = await tx.get('students/' + id);
  if (!student || (active && student.status === 'inactive')) throw new ManagementError('Confira se o aluno ainda faz parte da equipe.', 409);
  return student;
};

async function saveDirectory(tx, context, input) {
  const { env, root, user, now } = context;
  const settings = await tx.get(root) || {};
  if (input.action === 'save-contacts') {
    const contacts = managementContacts(input);
    if (contacts.emailEnabled && !mailReady(env)) throw new ManagementError('Configure o serviço de envio no Cloudflare para ativar os avisos.', 409);
    tx.set(root, { ...settings, ...contacts, updatedBy: user.uid, updatedAt: now });
    return { directory: staffDirectory(root, { ...settings, ...contacts }, env) };
  }
  const studentId = assertId(input.studentId);
  const student = await studentRecord(tx, studentId);
  const reserves = (settings.reserves || []).filter((item) => item.studentId !== studentId);
  if (input.remove !== true) {
    if (student.status !== 'inactive') throw new ManagementError('Escolha um cadastro inativo para a lista de suplentes.');
    if (reserves.length >= 30) throw new ManagementError('A lista comporta até 30 suplentes.');
    const note = managementText(input.note, 0, 240, 'Resuma a disponibilidade ou formação em até 240 caracteres.');
    reserves.push({ studentId, note, ready: input.ready === true });
  }
  tx.set(root, { ...settings, reserves });
  return { directory: staffDirectory(root, { ...settings, reserves }, env) };
}

async function saveDay(tx, context, input) {
  const { root, profile, user, technical, today, now } = context;
  const date = technical ? input.date : today;
  if (!validDate(date) || date < profile.startDate || date > today) throw new ManagementError('O dia precisa fazer parte desta temporada.');
  const studentId = assertId(technical ? input.studentId : user.studentId);
  const student = await studentRecord(tx, studentId, !technical);
  const path = root + '/days/' + date + '__' + studentId;
  const previous = await tx.get(path);
  const day = { ...previous, studentId, studentName: student.name || 'Integrante', date };
  if (input.action === 'answer-help') {
    if (!previous?.help) throw new ManagementError('Pedido de ajuda indisponível.', 404);
    const response = managementText(input.response, 3, 300, 'Registre a orientação em 3 a 300 caracteres.');
    day.help = { ...previous.help, response, answeredAt: now };
  } else if (input.action === 'help') {
    if (previous?.help && !previous.help.answeredAt) throw new ManagementError('Já existe um pedido em aberto. Aguarde o retorno do técnico.', 409);
    day.help = { ...dailyContent('help', input), at: now };
  } else {
    day.closing = { ...dailyContent('closing', input), at: now };
  }
  tx.set(path, day);
  return { day: cleanDay(day) };
}

async function prepareReplacement(tx, context, args) {
  const { root, workspace, user, now } = context;
  const { studentId, replacementId } = args;
  const settings = await tx.get(root) || {};
  if (replacementId) {
    if (replacementId === studentId) throw new ManagementError('Selecione outro integrante para a vaga.');
    const reserve = settings.reserves?.find((item) => item.studentId === replacementId && item.ready);
    const replacement = await studentRecord(tx, replacementId);
    if (!reserve || replacement.status !== 'inactive') throw new ManagementError('O suplente selecionado não está disponível.', 409);
    tx.set('students/' + replacementId, { status: 'active', archivedAt: null, archivedBy: null, reactivatedAt: now }, true);
    tx.set(root, { ...settings, reserves: (settings.reserves || []).filter((item) => item.studentId !== replacementId) });
  }
  tx.set('students/' + studentId, { status: 'inactive', archivedAt: now, archivedBy: user.name }, true);
  if (workspace.planningConfig) {
    const planningConfig = { ...workspace.planningConfig };
    for (const key of ['participantIds', 'captainIds', 'traineeIds']) {
      planningConfig[key] = (planningConfig[key] || []).filter((id) => id !== studentId && id !== replacementId);
    }
    if (replacementId) planningConfig.participantIds.push(replacementId);
    tx.set(workspacePath, { planningConfig }, true);
  }
}

async function saveConduct(tx, context, input) {
  const { root, technical, user, profile, today, now, env } = context;
  const studentId = assertId(technical ? input.studentId : user.studentId);
  await studentRecord(tx, studentId, ['record', 'confirm', 'respond', 'resolve'].includes(input.action));
  const path = root + '/members/' + studentId;
  const member = await tx.get(path) || emptyMemberManagement();
  if (input.action === 'student-email') {
    const saved = { ...member, email: managementEmail(input.email) };
    tx.set(path, saved);
    return { member: memberConductView(saved, true) };
  }
  if (input.action === 'mail') {
    const id = assertId(input.id);
    const occurrence = member.occurrences.find((item) => item.id === id && item.status === 'confirmed');
    if (!occurrence) throw new ManagementError('A ocorrência precisa estar confirmada para enviar o aviso.', 409);
    const jobPath = root + '/mail/' + studentId + '__' + id;
    const [settings, previous] = await Promise.all([tx.get(root), tx.get(jobPath)]);
    if (!previous) {
      const job = newOccurrenceMail({ env, settings: settings || {}, member, occurrence, now, seasonId: profile.seasonId, studentId });
      if (!job) return { mail: occurrenceMailView(null, env, settings, member) };
      tx.set(jobPath, job);
    }
    return { queued: { studentId, id }, mail: { status: 'queued' } };
  }
  const result = updateConduct(member, input, { actor: user, today, now, startDate: profile.startDate });
  const output = { member: memberConductView(result.member, technical) };
  if (result.unchanged) return output;
  if (result.removed) await prepareReplacement(tx, context, { studentId, replacementId: result.replacementId });
  if (result.confirmed) {
    const settings = await tx.get(root);
    const job = newOccurrenceMail({ env, settings: settings || {}, member: result.member, occurrence: result.confirmed, now, seasonId: profile.seasonId, studentId });
    output.mail = occurrenceMailView(job, env, settings, result.member);
    if (job) {
      output.queued = { studentId, id: result.confirmed.id };
      tx.set(root + '/mail/' + studentId + '__' + result.confirmed.id, job);
    }
  }
  tx.set(path, result.member);
  return output;
}

export async function handleManagementRequest(request, env, dependencies = {}) {
  try {
    if (env.TEAM_MANAGEMENT_ENABLED !== 'true') throw new ManagementError('O acompanhamento privado ainda precisa ser ativado no ambiente da equipe.', 503);
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) throw new ManagementError('Origem não autorizada.', 403);
    if (!['GET', 'POST'].includes(request.method)) throw new ManagementError('Método indisponível.', 405);
    const user = await (dependencies.authenticate || authenticate)(request, env);
    const store = dependencies.store || managementFirestore(env);
    const now = (dependencies.now || new Date()).toISOString();
    const today = teamDay(new Date(now));
    const technical = user.role === 'admin';
    const season = assertId(url.searchParams.get('season'));
    const root = 'seasonManagement/' + season;
    const context = { env, root, store, user, technical, now, today };
    if (request.method === 'GET') {
      const scoped = await assertSeason(store, season, technical);
      return json(await readManagement({ ...context, ...scoped, target: url.searchParams }));
    }
    const input = await readInput(request);
    if (!(technical ? adminActions : studentActions).has(input.action)) throw new ManagementError('Operação indisponível para este perfil.', 403);
    const requireOpenSeason = (tx) => assertSeason(tx, season);
    const saved = await store.transaction(async (tx) => {
      const scoped = { ...context, ...await requireOpenSeason(tx) };
      if (['save-contacts', 'reserve'].includes(input.action)) return saveDirectory(tx, scoped, input);
      if (input.action === 'student-email') return saveConduct(tx, scoped, input);
      if (scoped.profile.startDatePending) throw new ManagementError('Defina a data de início do ciclo antes de registrar treinos ou ocorrências.', 409);
      if (trainingActions.has(input.action)) return saveTrainingAssessment(tx, scoped, input);
      if (WEEKLY_REVIEW_ACTIONS.includes(input.action)) return saveWeeklyReview(tx, scoped, input);
      if (input.action === 'training-day-grade') return saveDailyReview(tx, scoped, input);
      if (['help', 'closing', 'answer-help'].includes(input.action)) return saveDay(tx, scoped, input);
      return saveConduct(tx, scoped, input);
    });
    const { queued, ...output } = saved;
    if (queued) {
      try {
        const job = await deliverOccurrenceMail({ store, root, ...queued, env, now, requireOpenSeason, fetcher: dependencies.fetch });
        if (job) output.mail = occurrenceMailView(job, env, null, null, Date.parse(now));
      } catch {
        // The incident is already saved. The outbox remains available for a retry.
      }
    }
    return json(output);
  } catch (error) {
    if (error instanceof ManagementError || error instanceof ApiError) return json({ error: error.message }, error.status);
    console.error('Team Management API', error.name);
    return json({ error: 'Não foi possível concluir a operação de gestão. Tente novamente.' }, 500);
  }
}
