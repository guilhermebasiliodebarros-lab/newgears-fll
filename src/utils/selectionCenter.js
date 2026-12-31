import { validDate } from './teamProcesses.js';
import { teamDay } from './seasonManagement.js';
export const SELECTION_KIND='selection-candidate';
export const MAX_SELECTION_CANDIDATES=150;
export const SELECTION_CRITERIA=[
 {id:'communication',label:'Comunicação · construção secreta',prompt:'Explica posições e instruções que a dupla consegue executar; escuta e confirma o que entendeu.'},
 {id:'construction',label:'Construção · desafio LEGO',prompt:'Monta com precisão, usa as peças disponíveis e ajusta a solução ao encontrar um problema.'},
 {id:'autonomy',label:'Autonomia · sequências e desafios',prompt:'Planeja ações, testa hipóteses e procura alternativas antes de pedir ajuda.'},
 {id:'teamwork',label:'Cooperação · desafios em equipe',prompt:'Respeita os turnos, divide materiais e inclui os colegas na solução.'},
 {id:'reflection',label:'Reflexão · explicação final',prompt:'Explica com suas palavras o que tentou, o que aprendeu e o que mudaria.'}
];
export const SELECTION_LEVELS={1:'Com apoio frequente',2:'Com algum apoio',3:'Com autonomia',4:'Com autonomia e adaptação'};
export const SELECTION_DECISIONS={pending:'Em avaliação',shortlist:'Pré-seleção',selected:'Selecionado',reserve:'Lista de espera',notSelected:'Não selecionado'};
export const safeSelectionId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const txt=(value,max,label,min=0)=>{if(typeof value!=='string'||value.trim().length<min||value.trim().length>max)throw Error('Confira '+label+'.');return value.trim();};
const iso=value=>{if(typeof value!=='string'||!Number.isFinite(Date.parse(value)))throw Error('Data de registro inválida.');return new Date(value).toISOString();};
export const emptySelectionInput=()=>({alias:'',className:'',evaluations:{},decision:'pending',decisionNote:''});
export function validateSelectionInput(input){
 if(!input||!input.evaluations||typeof input.evaluations!=='object'||Array.isArray(input.evaluations)||!Object.hasOwn(SELECTION_DECISIONS,input.decision))throw Error('Ficha de avaliação inválida.');
 const evaluations={};
 for(const [key,row] of Object.entries(input.evaluations)){
  if(!SELECTION_CRITERIA.some(c=>c.id===key)||!row||!Number.isInteger(row.level)||!Object.hasOwn(SELECTION_LEVELS,row.level)||!validDate(row.date))throw Error('Confira a avaliação da dinâmica.');
  evaluations[key]={level:row.level,date:row.date,note:txt(row.note,260,'a observação concreta da dinâmica',5)};
 }
 return {alias:txt(input.alias,80,'o nome curto ou apelido',2),className:txt(input.className,30,'a turma'),evaluations,decision:input.decision,decisionNote:txt(input.decisionNote,350,'a justificativa da decisão',input.decision==='pending'?0:5)};
}
export function validateSelectionRecord(record,{seasonId,candidateId}={}){
 if(!record||record.kind!==SELECTION_KIND||!safeSelectionId(record.seasonId)||seasonId&&record.seasonId!==seasonId||!safeSelectionId(record.id)||candidateId&&candidateId!==record.id||!Number.isSafeInteger(record.revision)||record.revision<1)throw Error('Ficha inválida ou de outra temporada.');
 if(record.removed===true)return {kind:SELECTION_KIND,id:record.id,seasonId:record.seasonId,revision:record.revision,updatedAt:iso(record.updatedAt),removed:true};
 return {kind:SELECTION_KIND,id:record.id,seasonId:record.seasonId,revision:record.revision,updatedAt:iso(record.updatedAt),removed:false,...validateSelectionInput(record)};
}
export function reviseSelectionRecord(previous,input,{seasonId,candidateId,expectedRevision,now=new Date().toISOString()}={}){
 if(!safeSelectionId(seasonId)||!safeSelectionId(candidateId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Identificação inválida.');
 const prior=previous?validateSelectionRecord(previous,{seasonId,candidateId}):null;
 if((prior?.revision||0)!==expectedRevision||prior?.removed)throw Error('A ficha mudou em outro acesso. Feche e confira os dados antes de salvar novamente.');
 const record={kind:SELECTION_KIND,id:candidateId,seasonId,revision:expectedRevision+1,updatedAt:iso(now)};
 // The existing workspace permits update, not delete. A replacement strips all live identifying fields.
 if(input?.action==='remove'&&prior)return validateSelectionRecord({...record,removed:true});
 if(input?.action!=='save')throw Error('Alteração inválida.');
 const data=validateSelectionInput(input.data);
 if(Object.values(data.evaluations).some(row=>row.date>teamDay(new Date(now))))throw Error('A avaliação deve ser de uma dinâmica já realizada.');
 return validateSelectionRecord({...record,...data,removed:false});
}
export function selectionSummary(rows){
 const candidates=rows.filter(row=>!row.removed),complete=candidates.filter(row=>Object.keys(row.evaluations).length===SELECTION_CRITERIA.length).length;
 return {total:candidates.length,complete,pending:candidates.length-complete,decisions:Object.fromEntries(Object.keys(SELECTION_DECISIONS).map(key=>[key,candidates.filter(row=>row.decision===key).length]))};
}
