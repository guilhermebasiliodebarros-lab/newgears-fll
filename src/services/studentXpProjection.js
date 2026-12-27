// Only the explicit student-projection stage writes these documents.
// They contain a deliberately smaller, owner-readable view of the raw ledger.
export function studentXpProjection(entry){
  const {studentId,seasonId,amount,source,sourceLabel,createdAt,undoneAt,notifyStudent,reason}=entry;
  return {studentId,seasonId,amount,source,sourceLabel:sourceLabel||source,createdAt,undone:Boolean(undoneAt),
    reason:amount>0||notifyStudent ? String(reason||'') : ''};
}
export function writeStudentXpProjection({transaction,store,db,workspace,recordId,entry}){
  if(workspace?.studentProjectionVersion!==1)return;
  transaction.set(store.doc(db,'students',entry.studentId,'xpStatements',recordId),studentXpProjection(entry));
}
