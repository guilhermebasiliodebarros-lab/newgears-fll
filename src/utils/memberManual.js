import { teamDay } from './seasonManagement.js';

export const MEMBER_MANUAL_TYPE='Manual do integrante';
export const isMemberManualEvent=event=>event?.type===MEMBER_MANUAL_TYPE;
export const manualId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(value);
const ids=['commitment','routine','evidence','closeout','rotation','support','safety'];
export const manualSectionTitles={
 commitment:'Nosso compromisso de equipe',
 routine:'A rotina do treino',
 evidence:'Evidências que contam a história',
 closeout:'Como fazer um bom fechamento',
 rotation:'Rodízio, garras e versões',
 support:'Acompanhamento e permanência',
 safety:'Segurança e privacidade',
};
export const defaultManualSections=()=>({
 commitment:'Somos uma equipe de aprendizagem. Respeite os colegas, compartilhe decisões e materiais, cumpra o combinado ou avise se precisar de ajuda. Um erro no teste também ensina. Ajude sem fazer a atividade pelo outro; dê espaço para todos experimentarem e explicarem.',
 routine:'Confira suas tarefas e o objetivo do treino. Das 10h40 às 11h, organize e envie o resumo do trabalho com as fotos reais pedidas. Das 11h às 11h20, explique o que fez, o que aprendeu e o que falta, com suas próprias palavras, sem texto decorado. Se não puder participar, avise o técnico.',
 evidence:'Identifique nome e versão, autor do trabalho, data real, o que foi testado e o resultado. Registre as fotos dos blocos do treino e do resultado, antes de desmontar. Vincule a evidência à tarefa, ao Diário ou à Oficina. Não invente nem recrie uma foto como se fosse antiga. Se faltar evidência, registre a pendência.',
 closeout:'Exemplo: garra Colibri V2, ajustamos o encaixe. Funcionou em 4 de 5 tentativas; uma peça caiu na curva. Foto real no registro da Oficina. Próximo passo: repetir cinco testes com o encaixe reforçado. Evite escrever apenas “fizemos tudo”. Resultado negativo também é válido.',
 rotation:'Antes de trocar de frente, compartilhe último teste, resultado, evidência e próximo passo. Dê nomes às garras e novas versões a mudanças reais. Quando houver versão oficial de competição, combine as revisões com o técnico, sem impedir ajustes necessários de segurança.',
 support:'Duas semanas de entregas realmente pendentes indicam uma conversa e um plano de apoio. Se após cerca de três semanas a dificuldade persistir, o técnico pode revisar a permanência, com critérios claros e oportunidade de melhoria. Ausências justificadas e circunstâncias individuais são consideradas. Não é punição ou saída automática.',
 safety:'Cuide do robô, kits e ferramentas. Peça orientação antes de atividades inseguras. Use somente os dados e fotos necessários; evite rostos, informações pessoais e avaliações de colegas nos registros compartilhados. Trate dificuldades e feedback individual em conversa privada.',
});
const exact=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
export function validateManualSections(input){
 if(!exact(input,ids))throw Error('Confira todas as seções do manual.');
 const sections=Object.fromEntries(ids.map(id=>{
  const body=typeof input[id]==='string'?input[id].trim():'';
  if(body.length<20||body.length>480)throw Error(manualSectionTitles[id]+': escreva entre 20 e 480 caracteres.');
  return [id,body];
 }));
 if(JSON.stringify(sections).length>2700)throw Error('O manual está muito longo. Resuma os combinados sem perder orientações essenciais.');
 return sections;
}
export const manualEventId=(seasonId,revision)=>'member-manual-'+seasonId+'-'+String(revision).padStart(6,'0');
export function validateManual(record){
 if(!record||!Number.isSafeInteger(record.revision)||record.revision<1||typeof record.at!=='string'||!Number.isFinite(Date.parse(record.at)))throw Error('Versão do manual inválida.');
 return {revision:record.revision,at:new Date(record.at).toISOString(),sections:validateManualSections(record.sections)};
}
export function memberManualHistory(events=[],seasonId){
 return events.filter(event=>isMemberManualEvent(event)&&event.seasonId===seasonId).flatMap(event=>{
  try{const record=validateManual(JSON.parse(event.description));if(event.id!==manualEventId(seasonId,record.revision))return[];return [{...record,id:event.id}];}catch{return[];}
 }).sort((a,b)=>b.revision-a.revision);
}
export const currentMemberManual=(events,seasonId)=>memberManualHistory(events,seasonId)[0]||null;
export function nextMemberManual({previous,sections,expectedRevision,confirmed,now=new Date()}){
 if(!confirmed)throw Error('Confirme a revisão do manual antes de publicar.');
 if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||expectedRevision!==(previous?.revision||0))throw Error('O manual mudou em outro acesso. Reabra a edição para conferir a nova versão.');
 const clean=validateManualSections(sections);
 if(previous&&JSON.stringify(clean)===JSON.stringify(previous.sections))throw Error('Altere os combinados antes de publicar uma nova edição.');
 return validateManual({revision:expectedRevision+1,at:now.toISOString(),sections:clean});
}
export function memberManualEvent(record,seasonId){
 if(!manualId(seasonId))throw Error('Temporada inválida.');
 const clean=validateManual(record), description=JSON.stringify(clean);
 if(description.length>3000)throw Error('O manual excede o limite de publicação.');
 return {seasonId,type:MEMBER_MANUAL_TYPE,title:'Manual do integrante · versão '+clean.revision,date:teamDay(new Date(clean.at)),time:'',priority:'normal',status:'concluido',location:'',description,author:'Equipe'};
}
export function describeMemberManual(record){
 return ['Versão '+record.revision,...ids.map(id=>manualSectionTitles[id]+': '+record.sections[id])].join('\n\n');
}
