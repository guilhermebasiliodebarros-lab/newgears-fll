import { recordDay } from './workspaceRecords.js';

export const DECISION_LIMIT=80;
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const text=(value,max,label,required=false)=>{
 if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim())) throw Error('Revise '+label+'.');
 return value.trim();
};
export const emptyDecision=(date='')=>({date,decision:'',reason:'',hypothesis:'',alternative:'',version:'',result:'',evidence:'',nextStep:''});
export function validateDecision(entry){
 if(!entry||!validId(entry.id))throw Error('Identificador de decisão inválido.');
 const date=recordDay(entry.date);
 if(date!==entry.date||!date)throw Error('Informe uma data válida.');
 return {id:entry.id,date,decision:text(entry.decision,180,'a decisão',true),reason:text(entry.reason,500,'o motivo',true),
 hypothesis:text(entry.hypothesis,400,'a hipótese',true),alternative:text(entry.alternative,400,'a alternativa considerada',true),
 version:text(entry.version,140,'a versão'),result:text(entry.result,500,'o resultado'),evidence:text(entry.evidence,300,'a referência de evidência'),
 nextStep:text(entry.nextStep,300,'o próximo passo')};
}
export const decisionPending=entry=>!entry.result||!entry.evidence;
export function reviseDecisionList(previous,entry,{edit=false}={}){
 if(!Array.isArray(previous)||previous.length>DECISION_LIMIT)throw Error('Diário inválido; não foi alterado.');
 const clean=validateDecision(entry),old=previous.find(item=>item.id===clean.id);
 if(edit&&!old)throw Error('A decisão não está mais disponível.');
 if(!edit&&old)throw Error('Essa decisão já foi registrada.');
 if(!edit&&previous.length>=DECISION_LIMIT)throw Error('Limite de decisões nesta temporada atingido. Exporte o histórico.');
 // Premises are immutable: when the team decides something different, create a new record.
 if(edit){
  const immutable=['date','decision','reason','hypothesis','alternative','version'];
  if(immutable.some(key=>old[key]!==clean[key]))throw Error('Registre uma nova decisão para alterar a escolha original.');
 }
 return previous.filter(item=>item.id!==clean.id).concat(clean);
}
export const sortDecisions=list=>[...list].sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
export function decisionsReport(list){
 return ['NEW GEARS · DIÁRIO DE DECISÕES DE ENGENHARIA','Registro interno da equipe. As referências correspondem a evidências reais, não a provas recriadas.','',...sortDecisions(list).flatMap(item=>[
   item.date+' · '+item.decision, 'Motivo: '+item.reason,'Hipótese: '+item.hypothesis,'Alternativa: '+item.alternative,'Versão / garra: '+(item.version||'Não aplicável / a definir'),
   'Resultado: '+(item.result||'Pendente'),'Evidência: '+(item.evidence||'Pendente'),'Próximo passo: '+(item.nextStep||'Não registrado'),'Status: '+(decisionPending(item)?'Pendente':'Com resultado e referência'),'',
 ])].join('\n');
}
