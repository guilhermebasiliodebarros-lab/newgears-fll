// Opaque references identify source records, not students. Never place source contents
// (private diary, report, photo or user identifiers) in the shared competition plan.
const trim = value => typeof value === 'string' ? value.trim() : '';
const short = (value, size = 110) => trim(value).slice(0, size);
export const RADAR_TYPES = {
 robot: { label:'Versão de robô', area:'engineering' }, attachment: { label:'Versão de garra', area:'engineering' },
 test: { label:'Teste registrado', area:'training' }, training: { label:'Registro de treino', area:'overview' },
 task: { label:'Tarefa concluída', area:'kanban' }, diary: { label:'Entrada do Diário', area:'logbook' },
 document: { label:'Relatório/documento', area:'weekly_reports' }, prototype: { label:'Protótipo de inovação', area:'logbook' },
 code: { label:'Código registrado', area:'engineering' }, decision: { label:'Decisão de engenharia', area:'engineering' },
};
const tokenRegex = /^\[NG-EV:([a-z]+):([0-9a-f]{16})\]$/;
const opaqueHash = input => {
  // FNV-1a 64-bit is used solely as a compact non-sensitive locator, not authentication.
  let hash = 14695981039346656037n;
  for (const char of String(input)) { hash ^= BigInt(char.codePointAt(0)); hash = BigInt.asUintN(64, hash * 1099511628211n); }
  return hash.toString(16).padStart(16,'0');
};
const asDate = value => /^\d{4}-\d{2}-\d{2}/.test(trim(value)) ? value.slice(0,10) : '';
const photo = value => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(value);
export const radarRef = (kind,key) => `[NG-EV:${kind}:${opaqueHash(key)}]`;
const validReference = value => {const match = tokenRegex.exec(value);return match && Object.hasOwn(RADAR_TYPES,match[1]);};
export function splitRadarEvidence(text) {
 const lines=trim(text).split('\n');
 return { references:[...new Set(lines.filter(validReference))], notes:lines.filter(line=>!validReference(line)).join('\n').trim() };
}
export function setRadarReference(evidence, ref, selected) {
 if(!validReference(ref)) throw Error('Referência de registro inválida.');
 const {references,notes}=splitRadarEvidence(evidence);
 const next=selected?[...new Set([...references,ref])]:references.filter(item=>item!==ref);
 const result=[notes,...next].filter(Boolean).join('\n');
 if(result.length>1200)throw Error('Limite de evidência atingido. Resuma a descrição ou remova uma referência.');
 return result;
}
export const radarReferenceType = ref => tokenRegex.exec(ref)?.[1];
export function buildRadarSource(kind, raw, seasonId) {
 if(!Object.hasOwn(RADAR_TYPES,kind)||!raw||raw.seasonId!==seasonId||!trim(raw.id)) return null;
 let title='', description='', date=asDate(raw.date||raw.reportDate||raw.completedAt||raw.updatedAt||raw.createdAt), flags=[];
 if(kind==='robot'||kind==='attachment') {
  title=[short(raw.name),short(raw.version,40)].filter(Boolean).join(' · ')||RADAR_TYPES[kind].label;
  if(!trim(raw.changes)&&!trim(raw.testResult)&&!photo(raw.image)) return null;
  description=short(raw.testResult||raw.changes,240); flags=[photo(raw.image)?'Foto salva':'Sem foto',trim(raw.testResult)?'Resultado registrado':'Sem resultado de teste'];
 } else if(kind==='test') {
  if(!Number.isFinite(raw.score)&&!Number.isFinite(raw.time))return null;
  title='Tentativa registrada';description=[Number.isFinite(raw.score)?`Pontuação registrada: ${raw.score}`:'',Number.isFinite(raw.time)?`Tempo: ${raw.time} s`:''].filter(Boolean).join(' · ');
 } else if(kind==='task') {
  if(raw.status!=='done'||(!trim(raw.evidence)&&!/^https?:\/\//i.test(trim(raw.evidenceUrl))))return null;
  title=short(raw.text)||'Tarefa concluída';description=short(raw.evidence,240);if(raw.evidenceUrl)flags.push('Link informado');
 } else if(kind==='diary') {
  if(!trim(raw.text))return null;
  title='Entrada do Diário';description=short(raw.text,240);flags=['Texto registrado'];
 } else if(kind==='training') {
  if(!trim(raw.text))return null;
  title='Evidência de treino';description=short(raw.text,240);flags=['Andamento registrado; confira a foto na origem'];
 } else if(kind==='document') {
  if(raw.status==='withdrawn')return null;
  if(!trim(raw.title)&&!trim(raw.summary)&&!trim(raw.fileName))return null;
  title=short(raw.title)||'Relatório semanal';description=short(raw.summary||raw.description,240);if(trim(raw.fileName))flags.push('Arquivo anexado');
 } else if(kind==='prototype') {
  if(!trim(raw.improvement)&&!trim(raw.result)&&!photo(raw.photo))return null;
  title=[short(raw.version,40),short(raw.focus,80)].filter(Boolean).join(' · ')||'Protótipo';description=short(raw.result||raw.improvement,240);flags=[photo(raw.photo)?'Foto salva':'Sem foto'];
 } else if(kind==='decision') {
  if(!trim(raw.result)||!trim(raw.evidence)||!trim(raw.decision))return null;
  title=short(raw.decision);description=short(raw.result,240);flags=['Resultado e referência registrados'];
 } else if(kind==='code') {
  if(!trim(raw.description)&&!photo(raw.image))return null;
  title=short(raw.title)||'Código';description=short(raw.description,240);if(photo(raw.image))flags.push('Captura registrada');
 }
 return {ref:radarRef(kind,raw.path||raw.id),kind,title,description,date,flags,area:RADAR_TYPES[kind].area};
}

export function radarRows(criteria,sources,{technical=false,loaded=false,unavailable=[],truncated=[]}={}) {
 const lookup=new Map(sources.map(source=>[source.ref,source]));
 return criteria.map(criterion=>{
  const {references,notes}=splitRadarEvidence(criterion.evidence);
  const verified=references.filter(ref=>lookup.has(ref));
  const unknown=technical&&loaded?references.filter(ref=>!lookup.has(ref)): [];
  const incomplete=unknown.some(ref=>unavailable.includes(radarReferenceType(ref))||truncated.includes(radarReferenceType(ref)));
  const manual=Boolean(notes.trim().length>=8||trim(criterion.evidenceUrl));
  const status=references.length
   ? (!technical || !loaded ? 'saved' : unknown.length ? (incomplete?'unconfirmed':'missing'):'linked')
   : manual?'manual':'empty';
  return {...criterion,references,notes,verified,unknown,status};
 });
}
