import { doc,getDocFromServer,collection,query,where,orderBy,limit,getDocsFromServer } from 'firebase/firestore';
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
  if(workspace.studentProjectionVersion!==1)return {xp,records:[],statementReady:false};
  const statement=await getDocsFromServer(query(collection(db,'students',user.studentId,'xpStatements'),
    where('seasonId','==',seasonId),orderBy('createdAt','desc'),limit(30)));
  const records=statement.docs.map(item=>{
    const {amount,source,sourceLabel,createdAt,undone,reason}=item.data();
    return {id:item.id,amount,source,sourceLabel,createdAt,undone,reason};
  });
  return {xp,records,statementReady:true};
}
