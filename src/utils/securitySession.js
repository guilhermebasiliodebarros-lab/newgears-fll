// Roles are read from the post-lockdown ACL and must agree with the verified
// original account. A client-supplied role or localStorage is never authority.
export function resolveSecuritySession(account, verified, original) {
  const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
  const email = normalize(account?.email);
  if (!account?.uid || account.emailVerified !== true || !email || !verified || !original || verified.active !== true || original.active !== true
    || normalize(verified.email) !== email || normalize(original.email) !== email
    || !['admin', 'student'].includes(verified.role)
    || original.role !== verified.role
    || (verified.studentId || '') !== (original.studentId || '')
    || typeof original.name !== 'string' || !original.name.trim()
    || (verified.role === 'student' && (typeof verified.studentId !== 'string' || !verified.studentId || verified.studentId.includes('/')))
    || (verified.role === 'admin' && (account.emailVerified !== true || verified.studentId))) {
    throw new Error('Sua conta ainda não está autorizada. Procure o técnico da equipe.');
  }
  return { uid: account.uid, role: verified.role, studentId: verified.studentId || '', name: original.name, email };
}
