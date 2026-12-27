import { collection, doc, getDocs, writeBatch } from 'firebase/firestore';
import { safeTeamStudent } from '../utils/teamDirectory.js';

// Only the technical account, independently authorized by rules, can reconcile
// the directory. No passwords, XP, grades or other private fields leave students.
export async function syncSecureDirectory(db, roster) {
  if (!Array.isArray(roster)) throw new Error('Cadastro inválido.');
  const before = await getDocs(collection(db, 'securityTeamDirectory'));
  const byId = new Map(before.docs.map(entry => [entry.id, entry.data()]));
  const next = new Map(roster.map(safeTeamStudent).filter(s => s.id && s.name).map(s => [s.id,s]));
  const writes = [];
  for (const [id, value] of next) {
    const old = byId.get(id);
    if (!old || Object.keys(old).length !== Object.keys(value).length || Object.keys(value).some(key => value[key] !== old[key])) writes.push([id,value]);
  }
  for (const [id, old] of byId) if (!next.has(id) && old.status !== 'inactive') {
    writes.push([id, safeTeamStudent({ ...old, id, status:'inactive' })]);
  }
  // No deletion: an inactive directory record ceases to be readable by students.
  for (let offset=0; offset<writes.length; offset+=400) {
    const batch=writeBatch(db);
    for(const [id,value] of writes.slice(offset,offset+400)) batch.set(doc(db,'securityTeamDirectory',id),value);
    await batch.commit();
  }
}
