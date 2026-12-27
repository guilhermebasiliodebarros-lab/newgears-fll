import { auth } from '../firebase';
import { readSecureCoachXp } from './secureCoachXp';
import { readSecureStudentXp } from './secureStudentXp';
import { createKeylessCoachManagement } from './keylessManagement';
import { createKeylessStudentManagement } from './keylessStudentManagement';
import { createGmailAlerts } from './gmailAlerts';

export function managementClient(season, { coachXpDb, studentXpDb } = {}) {
  const coach = coachXpDb ? createKeylessCoachManagement({ db: coachXpDb, getAccount: () => auth.currentUser, seasonId: season, gmail: createGmailAlerts(() => auth.currentUser) }) : null;
  const student=studentXpDb?createKeylessStudentManagement({db:studentXpDb,getAccount:()=>auth.currentUser,seasonId:season}):null;
  async function request(query, input) {
    if (!auth.currentUser) throw new Error('Entre pelo acesso autenticado da equipe.');
    if (!input && query.section === 'xp' && coachXpDb) {
      return readSecureCoachXp({ db: coachXpDb, account: auth.currentUser, seasonId: season, selectedId: query.studentId });
    }
    if (!input && query.section === 'xp' && studentXpDb) {
      return readSecureStudentXp({ db:studentXpDb,account:auth.currentUser,seasonId:season });
    }
    if (coach) return input ? coach.write(input) : coach.read(query);
    if (student) return input ? student.write(input) : student.read(query);
    const url = '/api/team-management?' + new URLSearchParams({ season, ...query });
    const headers = { Authorization: 'Bearer ' + await auth.currentUser.getIdToken() };
    let response;
    if (input) {
      headers['Content-Type'] = 'application/json';
      response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(input) });
    } else {
      response = await fetch(url, { headers, cache: 'no-store' });
    }
    let data;
    try { data = await response.json(); }
    catch { throw new Error('O acompanhamento privado ainda não está disponível neste endereço.'); }
    if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
    return data;
  }
  return { read: (query) => request(query), write: (data) => request({}, data) };
}
