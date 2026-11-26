import { auth } from '../firebase';

export function managementClient(season) {
  async function request(query, input) {
    if (!auth.currentUser) throw new Error('Entre pelo acesso autenticado da equipe.');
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
