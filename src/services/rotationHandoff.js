import { doc, runTransaction } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { activeManagementProfile } from '../utils/seasonManagement.js';
import { makeHandoffEvent, isHandoffEvent } from '../utils/rotationHandoff.js';
import { sameValue } from '../utils/recordConflicts.js';
const adapter = { doc, runTransaction };
const validId = id => typeof id === 'string' && /^handoff-[\w-]{1,100}$/.test(id);
function projected(event) { return { ...event, active: true }; }

export async function publishRotationHandoff({ db, user, seasonId, id, date, today, front, result, evidence, next, reviewed, store = adapter }) {
  if (user?.type !== 'admin' || !validId(id)) throw Error('Somente o técnico pode publicar uma passagem.');
  return store.runTransaction(db, async tx => {
    const settings = await assertActiveSeason(tx, db, seasonId, store);
    const profile = activeManagementProfile(settings);
    const event = makeHandoffEvent({ seasonId, date, today, startDate: profile?.startDate, front, result, evidence, next, reviewed });
    const reference = store.doc(db, 'events', id);
    const previous = (await tx.get(reference)).data();
    if (previous && (!isHandoffEvent(previous) || !sameValue(previous, event))) throw Error('Este registro já foi publicado com outros dados. Abra uma nova passagem.');
    if (!previous) tx.set(reference, event);
    // Exact existing validStudentAgendaEvent fields; no extra permissions.
    if (settings.studentProjectionVersion === 1) tx.set(store.doc(db, 'studentAgenda', seasonId, 'events', id), projected(event));
    return { id, ...event };
  });
}

export async function withdrawRotationHandoff({ db, user, seasonId, note, store = adapter }) {
  if (user?.type !== 'admin' || !validId(note?.id) || note.seasonId !== seasonId) throw Error('Somente o técnico pode retirar uma passagem da temporada.');
  return store.runTransaction(db, async tx => {
    const settings = await assertActiveSeason(tx, db, seasonId, store);
    const reference = store.doc(db, 'events', note.id);
    const previous = (await tx.get(reference)).data();
    if (!previous) return;
    if (!isHandoffEvent(previous) || previous.seasonId !== seasonId || previous.description !== note.description) throw Error('O registro mudou. Consulte a versão atual antes de retirar.');
    tx.delete(reference);
    if (settings.studentProjectionVersion === 1) tx.set(store.doc(db, 'studentAgenda', seasonId, 'events', note.id), { ...projected(previous), description: '', active: false });
  });
}
