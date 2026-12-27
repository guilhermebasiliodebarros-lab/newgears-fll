import { auth,db } from '../firebase';
import {freeReportsEnabled,saveFreeReport,getFreeReportFile,withdrawFreeReport,markFreeReportRead,loadFreeReportExpectations,saveFreeReportExemption} from './keylessWeeklyReports';
import {doc,getDocFromServer} from 'firebase/firestore';

const baseUrl = (import.meta.env.VITE_REPORTS_API_BASE || '/api/reports').replace(/\/$/, '');

async function authorization() {
  if (!auth.currentUser) throw new Error('Entre novamente para acessar os relatórios.');
  return `Bearer ${await auth.currentUser.getIdToken()}`;
}

async function api(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers: { Authorization: await authorization(), ...options.headers } });
  let data;
  try { data = await response.json(); }
  catch { throw new Error('A API de relatórios não está disponível. O técnico precisa conferir a configuração do servidor.'); }
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.');
  return data;
}

export const loadReportsSession = () => api('/session');
export const loadTeamDirectory = () => api('/team-directory', { cache: 'no-store' });
export const loadReminderInbox = () => api('/reminders/inbox');
export const loadReminderSettings = () => api('/reminders/settings');
export const saveReminderSettings = (config) => api('/reminders/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) });
export const loadBackupPrivateData = (scope) => api(`/backup?${new URLSearchParams({ scope })}`);
export const loadReportExpectations = async (seasonId,weekStart) => await freeReportsEnabled(db,auth.currentUser)?loadFreeReportExpectations({db,account:auth.currentUser,seasonId,weekStart}):api(`/expectations?${new URLSearchParams({seasonId,weekStart})}`);
export const saveReportExemption = async data => await freeReportsEnabled(db,auth.currentUser)?saveFreeReportExemption({db,account:auth.currentUser,...data}):api('/expectations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
async function localReport(id){try{return (await getDocFromServer(doc(db,'weeklyReports',id))).data()?.storageMode==='firestore-small';}catch{return false;}}
export const deleteWeeklyReport = async (id) => await localReport(id)?withdrawFreeReport({db,account:auth.currentUser,id}):api(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const notifyWeeklyReport = async (id) => await localReport(id)?{emailStatus:'not_configured',message:'Relatório salvo no sistema. O envio de e-mail dos relatórios ainda não foi configurado.'}:api(`/${encodeURIComponent(id)}/notify`, { method: 'POST' });
export const markWeeklyReportRead = async (id) => await localReport(id)?markFreeReportRead({db,account:auth.currentUser,id}):api(`/${encodeURIComponent(id)}/read`, { method: 'POST' });
export const getWeeklyReportFile = async (id,download=false) => await localReport(id)?getFreeReportFile({db,account:auth.currentUser,id}):api(`/${encodeURIComponent(id)}/file${download?'?download=1':''}`);

export async function saveWeeklyReport({ id, details, file, expectedRevision, onProgress = () => {} }) {
  if(await freeReportsEnabled(db,auth.currentUser)&&(!id||await localReport(id)))return saveFreeReport({db,account:auth.currentUser,id,details,file,expectedRevision,onProgress});
  const token = await authorization();
  const form = new FormData();
  Object.entries(details).forEach(([key, value]) => form.append(key, Array.isArray(value) ? JSON.stringify(value) : value));
  if (file) form.append('file', file);
  if (id) form.append('expectedRevision', String(expectedRevision));
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(id ? 'PATCH' : 'POST', `${baseUrl}${id ? `/${encodeURIComponent(id)}` : ''}`);
    xhr.timeout = 120000;
    xhr.setRequestHeader('Authorization', token);
    xhr.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(Math.min(99, Math.round(event.loaded / event.total * 100))); };
    xhr.onerror = () => reject(new Error('Falha de conexão. Confira a internet e tente novamente.'));
    xhr.ontimeout = () => reject(new Error('O envio demorou demais. Confira a listagem antes de tentar novamente.'));
    xhr.onabort = () => reject(new Error('Envio cancelado.'));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status < 200 || xhr.status >= 300) {
          const error = new Error(data.error || 'Erro ao salvar o relatório.');
          if (data.code === 'record-conflict') { error.code = data.code; error.currentRecord = data.currentRecord; }
          reject(error); return;
        }
        onProgress(100);
        resolve(data);
      } catch { reject(new Error('A API de relatórios não está disponível. Peça ao técnico para conferir a configuração.')); }
    };
    xhr.send(form);
  });
}

export const saveReportRecipient = (recipient) => api(`/recipients${recipient.id ? `/${encodeURIComponent(recipient.id)}` : ''}`, {
  method: recipient.id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(recipient),
});
export const deleteReportRecipient = (id) => api(`/recipients/${encodeURIComponent(id)}`, { method: 'DELETE' });

// Confidential observations use the authenticated reports API, never client Firestore reads.
export const loadCoachingStatus = (signal) => api('/coaching/status', { signal });
export const loadCoachingHistory = (seasonId, studentId, cursor, signal) => api(`/coaching?${new URLSearchParams({ seasonId, studentId, ...(cursor ? { cursor } : {}) })}`, { signal });
export const saveCoachingObservation = (data) => api('/coaching', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
