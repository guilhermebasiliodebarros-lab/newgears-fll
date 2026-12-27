import { collection, doc, getDocFromServer, getDocsFromServer, query, where } from 'firebase/firestore';
import { resolveSecuritySession } from '../utils/securitySession.js';
import { xpRanking, xpStatement } from '../utils/seasonXp.js';
import { activeManagementProfile, isManagementId } from '../utils/seasonManagement.js';

const firebaseRead = { collection, doc, getDocFromServer, getDocsFromServer, query, where };

// The technical account already has explicit Firestore access to these records.
// Use its Firebase identity and the live rules instead of a server credential.
// Never use a student token to retrieve raw XP entries: the server redacts those.
export async function readSecureCoachXp({ db, account, seasonId, selectedId, store = firebaseRead }) {
  if (!db || !isManagementId(account?.uid) || !isManagementId(seasonId)) throw new Error('Entre na temporada atual com sua conta autenticada.');
  const get = (path) => store.getDocFromServer(store.doc(db, path));
  const [verified, original] = await Promise.all([
    get('securityVerifiedMembers/' + account.uid), get('weeklyReportMembers/' + account.uid),
  ]);
  const current = resolveSecuritySession(account, verified.data(), original.data());
  if (current.role !== 'admin' || current.studentId) throw new Error('A classificação é privada e pertence ao técnico responsável.');
  const workspace = (await get('settings/workspace_season')).data();
  if (workspace?.activeSeasonId !== seasonId || activeManagementProfile(workspace)?.seasonId !== seasonId) {
    throw new Error('Abra a temporada atual para consultar o XP.');
  }
  const roster = await store.getDocsFromServer(store.collection(db, 'students'));
  const ranking = xpRanking(roster.docs.map(record => ({ ...record.data(), id: record.id })));
  const studentId = selectedId || ranking[0]?.id;
  if (!studentId) return { ranking, records: [] };
  if (!isManagementId(studentId)) throw new Error('Confira o integrante selecionado.');
  const student = ranking.find(row => row.id === studentId);
  if (!student) throw new Error('Confira o integrante selecionado.');
  const records = await store.getDocsFromServer(store.query(store.collection(db, 'xpRecords'),
    store.where('studentId', '==', studentId), store.where('seasonId', '==', seasonId)));
  return { ranking, xp: student.xp, records: xpStatement(records.docs.map(record => ({ ...record.data(), id: record.id })), studentId, seasonId, true) };
}
