import { doc, getDoc } from 'firebase/firestore';
import { resolveSecuritySession } from '../utils/securitySession.js';

// Works on Spark without adding server secrets or paid services. The rules
// only expose a caller's own membership and require the validated UID/email.
export async function loadSecuritySession(db, account) {
  const [verified, original] = await Promise.all([
    getDoc(doc(db, 'securityVerifiedMembers', account.uid)),
    getDoc(doc(db, 'weeklyReportMembers', account.uid)),
  ]);
  const user = resolveSecuritySession(account, verified.data(), original.data());
  if (user.role === 'student') {
    const student = await getDoc(doc(db, 'students', user.studentId));
    if (!student.exists() || student.data().status === 'inactive') {
      throw new Error('Seu acesso à equipe não está ativo.');
    }
  }
  return { user };
}
