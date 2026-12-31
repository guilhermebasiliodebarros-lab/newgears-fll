import { validDate } from './teamProcesses.js';
import { evidenceMissing } from './engineeringEvidence.js';
import { teamDay } from './seasonManagement.js';

export const COMPETITION_VERSION_TYPE = 'Versão oficial do torneio';
export const MAX_OFFICIAL_GRIPPERS = 8;
export const isCompetitionVersionEvent = event => event?.type === COMPETITION_VERSION_TYPE;
export const versionId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
const text = (value, max, min = 0) => typeof value === 'string' && value.trim().length >= min && value.trim().length <= max && !/[\r\n]/.test(value.trim());

function fingerprint(record) {
  // A change marker for a visible review warning, not a security signature.
  // Include the actual recorded test and evidence so a changed reference cannot
  // silently become the already-confirmed version, even with the same label.
  const str=value=>typeof value==='string'?value:'';
  const value=JSON.stringify([str(record.name),str(record.version),str(record.date),str(record.changes),str(record.testResult),str(record.image),Array.isArray(record.roundIds)?record.roundIds:[],str(record.roundId)]);
  let a=2166136261,b=0x9e3779b9;
  for(let i=0;i<value.length;i++){const n=value.charCodeAt(i);a=Math.imul(a^n,16777619);b=Math.imul(b^n,0x85ebca6b);}
  return (a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}

export function versionReference(record, seasonId) {
  if(!record || !versionId(record.id) || record.seasonId!==seasonId || !text(record.name,100,1) || !text(record.version,40,1) || !validDate(record.date)) throw Error('Escolha uma versão identificada e datada, salva nesta temporada.');
  return { id:record.id,name:record.name.trim(),version:record.version.trim(),date:record.date,complete:evidenceMissing(record).length===0,mark:fingerprint(record) };
}
function validRef(v) {
  return v && versionId(v.id) && text(v.name,100,1) && text(v.version,40,1) && validDate(v.date) && typeof v.complete==='boolean' && /^[a-f0-9]{16}$/.test(v.mark);
}
function compareReferences(a,b) {
  return a?.id===b?.id && a?.name===b?.name && a?.version===b?.version && a?.date===b?.date && a?.complete===b?.complete && a?.mark===b?.mark;
}
const cleanRef=ref=>({id:ref.id,name:ref.name.trim(),version:ref.version.trim(),date:ref.date,complete:ref.complete,mark:ref.mark});
export function validateCompetitionVersion(record) {
  if(!record || !Number.isSafeInteger(record.revision) || record.revision<1 || !['freeze','reopen'].includes(record.action) || typeof record.at!=='string' || !Number.isFinite(Date.parse(record.at)) || !text(record.reason,240,record.action==='reopen'?5:0) || !validRef(record.robot) || !Array.isArray(record.grippers) || record.grippers.length>MAX_OFFICIAL_GRIPPERS || !record.grippers.every(validRef) || new Set(record.grippers.map(g=>g.id)).size!==record.grippers.length) throw Error('Registro oficial de versão inválido.');
  return {revision:record.revision,action:record.action,at:new Date(record.at).toISOString(),reason:record.reason.trim(),robot:cleanRef(record.robot),grippers:record.grippers.map(cleanRef)};
}

export function nextCompetitionVersion({previous,expectedRevision,action,selectedRobot,selectedGrippers=[],reason='Geração da versão oficial',confirmed,allowPending=false,seasonId,robots=[],attachments=[],now=new Date()}) {
  if(!versionId(seasonId) || !Number.isSafeInteger(expectedRevision) || expectedRevision<0 || !confirmed || !['freeze','reopen'].includes(action)) throw Error('Confira e confirme a alteração da versão.');
  const revision=previous?.revision||0;
  if(revision!==expectedRevision)throw Error('A versão oficial mudou em outro acesso. Reabra o formulário e confira o histórico.');
  if(action==='reopen'){
    if(previous?.action!=='freeze')throw Error('Não há uma configuração congelada para reabrir.');
    return validateCompetitionVersion({revision:revision+1,action,at:now.toISOString(),reason,robot:previous.robot,grippers:previous.grippers});
  }
  if(previous?.action==='freeze')throw Error('Reabra a versão oficial antes de confirmar uma configuração diferente.');
  if(!validRef(selectedRobot) || !Array.isArray(selectedGrippers) || selectedGrippers.length>MAX_OFFICIAL_GRIPPERS || !selectedGrippers.every(validRef) || new Set(selectedGrippers.map(g=>g.id)).size!==selectedGrippers.length)throw Error('Selecione um robô e até oito garras, sem duplicações.');
  const robot=versionReference(robots.find(row=>row.id===selectedRobot.id),seasonId);
  const grippers=selectedGrippers.map(ref=>versionReference(attachments.find(row=>row.id===ref.id),seasonId));
  if(!compareReferences(robot,selectedRobot) || grippers.some((ref,i)=>!compareReferences(ref,selectedGrippers[i])))throw Error('Um registro de referência mudou. Atualize a oficina e confira antes de congelar.');
  if(!allowPending && [robot,...grippers].some(ref=>!ref.complete))throw Error('Há pendências de teste ou foto. Complete os registros ou confirme explicitamente que continua como pendência.');
  return validateCompetitionVersion({revision:revision+1,action,at:now.toISOString(),reason,robot,grippers});
}

export function competitionVersionEvent(record,seasonId) {
  const clean=validateCompetitionVersion(record);
  const description=JSON.stringify(clean);
  if(!versionId(seasonId)||description.length>3000)throw Error('O registro excede o limite. Reduza os nomes das versões selecionadas ou o motivo.');
  return {
    seasonId,type:COMPETITION_VERSION_TYPE,title:clean.action==='freeze'?'Configuração oficial confirmada':'Configuração oficial reaberta',
    date:teamDay(new Date(clean.at)),time:'',priority:'normal',status:'concluido',location:'',description,author:'Equipe',
  };
}

export function competitionVersionHistory(events=[],seasonId) {
  return events.filter(row=>isCompetitionVersionEvent(row)&&row.seasonId===seasonId).flatMap(row=>{
    try {return [validateCompetitionVersion(JSON.parse(row.description))];} catch{return [];}
  }).sort((a,b)=>b.revision-a.revision);
}
export const currentCompetitionVersion=(events,seasonId)=>competitionVersionHistory(events,seasonId)[0]||null;

export function versionReferenceWarning(record, frozen, kind) {
  if(frozen?.action!=='freeze')return '';
  const refs=kind==='robot'?[frozen.robot]:frozen.grippers;
  const official=refs.find(ref=>ref.id===record.id);
  if(official) {
    try {
      return compareReferences(versionReference(record,record.seasonId),official) ? 'Versão oficial' : 'A referência oficial foi alterada; confira e mantenha a versão anterior no histórico.';
    } catch{return 'A referência oficial foi alterada; confira a identificação.';}
  }
  return 'Versão diferente da configuração oficial; não substitui a que foi congelada.';
}

export function missingOfficialReferences(record, robots,attachments) {
  if(record?.action!=='freeze')return [];
  return [!robots.some(r=>r.id===record.robot.id)?record.robot:null,...record.grippers.filter(ref=>!attachments.some(r=>r.id===ref.id))].filter(Boolean);
}

export function describeCompetitionVersion(record) {
  const format=ref=>ref.name+' · '+ref.version+(ref.complete?' (evidência completa)':' (evidência pendente)');
  return ['Revisão '+record.revision+' · '+(record.action==='freeze'?'Congelada':'Reaberta'), 'Confirmação: '+new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(record.at)), 'Robô: '+format(record.robot), 'Garras: '+(record.grippers.length?record.grippers.map(format).join('; '):'nenhuma cadastrada'), record.reason?'Motivo/observação: '+record.reason:''].filter(Boolean).join('\n');
}
