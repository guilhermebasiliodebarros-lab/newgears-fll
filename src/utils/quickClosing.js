// The daily record stays in the existing private three-field schema. Older records
// contain free-form learning; these are displayed unchanged, never inferred as evidence.
const prefixes={recorded:'Evidência registrada: ',pending:'Evidência pendente: '};
const maxText=300;
const priorMarker='\nAprendizado anterior: ';
export const closureEvidenceOptions=[
 {value:'recorded',label:'Já registrei a evidência'},
 {value:'pending',label:'Ficou pendente'},
];
export function parseClosingEvidence(value){
 const original=typeof value==='string'?value:'';
 const status=Object.keys(prefixes).find(key=>original.startsWith(prefixes[key]));
 if(!status)return {status:original?'legacy':'',text:original,prior:'',label:original?'Aprendizado anterior':'Evidência não registrada'};
 const content=original.slice(prefixes[status].length);
 const marker=content.lastIndexOf(priorMarker);
 return {status,text:marker<0?content:content.slice(0,marker),prior:marker<0?'':content.slice(marker+priorMarker.length),label:status==='recorded'?'Evidência registrada':'Evidência pendente'};
}
export const closingPrior=value=>{const p=parseClosingEvidence(value);return p.status==='legacy'?p.text:p.prior;};
export const closureEvidenceMax=(status,previous='')=>{const prior=closingPrior(previous);return maxText-(prefixes[status]?.length||0)-(prior?priorMarker.length+prior.length:0);};
const clean=(value,label,max=300)=>{
 const result=typeof value==='string'?value.trim():'';
 if(result.length<3||result.length>max)throw Error(label+' (3 a '+max+' caracteres).');
 return result;
};
export function quickClosingPayload(form,previous){
 const delivered=clean(form.get('delivered'),'Conte o resultado do treino');
 const next=clean(form.get('next'),'Conte o próximo passo');
 const status=form.get('evidenceStatus');
 let learned;
 if(status==='legacy'&&parseClosingEvidence(previous?.learned).status==='legacy'){
  // A legacy entry may still contain up to 300 meaningful characters. Preserve it
  // verbatim on an unrelated edit, but prompt the owner to classify future evidence.
  learned=previous.learned;
 }else{
  if(!Object.hasOwn(prefixes,status))throw Error('Escolha se registrou a evidência ou se ficou pendente.');
  const prior=closingPrior(previous?.learned);
  const room=closureEvidenceMax(status,previous?.learned);
  if(room<3)throw Error('O aprendizado anterior ocupa todo o espaço disponível. Mantenha o registro anterior; documente a evidência no Diário para não perder o texto.');
  const evidence=clean(form.get('evidence'),status==='recorded'?'Informe onde encontrar a evidência real':'Informe o que ficou pendente',room);
  learned=prefixes[status]+evidence+(prior?priorMarker+prior:'');
 }
 return {action:'closing',delivered,learned,next};
}
