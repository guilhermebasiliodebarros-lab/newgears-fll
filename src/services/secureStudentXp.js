import { doc,getDocFromServer } from 'firebase/firestore';
import { loadSecuritySession } from './securitySession.js';
import { activeManagementProfile } from '../utils/seasonManagement.js';

// Do not read or expose the raw ledger. The student's own profile already
// contains the authoritative balance and notices expressly intended for them.
export async function readSecureStudentXp({db,account,seasonId}) {
  const {user}=await loadSecuritySession(db,account);
  if(user.role!=='student')throw Error('Entre no seu perfil de aluno.');
  const workspace=(await getDocFromServer(doc(db,'settings','workspace_season'))).data();
  if(activeManagementProfile(workspace)?.seasonId!==seasonId)throw Error('Abra a temporada atual para consultar seu XP.');
  const profile=(await getDocFromServer(doc(db,'students',user.studentId))).data();
  if(!profile||profile.status==='inactive')throw Error('Seu acesso à equipe não está ativo.');
  const xp=Number(profile.xp);
  if(!Number.isSafeInteger(xp))throw Error('A pontuação precisa ser conferida pelo técnico.');
  return {xp,records:[],statementReady:false};
}
