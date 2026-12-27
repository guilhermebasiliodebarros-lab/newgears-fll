export const SKILLS = [
  ['build','Montagem e mecânica','Construir, desmontar e melhorar mecanismos.','Engenharia'],
  ['code','Programação','Experimentar a lógica e explicar o código.','Engenharia'],
  ['test','Testes e investigação','Repetir testes e aprender com as tentativas.','Engenharia'],
  ['research','Pesquisa e criatividade','Pesquisar problemas e testar ideias.','Inovação'],
  ['present','Comunicação','Explicar o trabalho e escutar perguntas.','Gestão'],
  ['collaborate','Colaboração','Ouvir, compartilhar e ajudar o grupo.','Gestão'],
  ['initiative','Iniciativa e organização','Combinar próximos passos e registrar avanços.','Gestão'],
  ['autonomy','Autonomia','Experimentar uma solução, buscar referências e pedir ajuda quando necessário.','Multidisciplinar'],
];
export const SKILL_LEVELS = { unobserved:'A explorar', learning:'Estou praticando', confident:'Consigo explicar', sharing:'Posso compartilhar' };
export const ROTATION_OPTIONS = { undecided:'A combinar com o técnico', 'Engenharia':'Engenharia', 'Inovação':'Inovação', 'Gestão':'Gestão', 'Multidisciplinar':'Multidisciplinar' };
export const emptySkills = () => ({ levels:Object.fromEntries(SKILLS.map(([key])=>[key,'unobserved'])), strength:'', nextStep:'', goal:'', evidence:'', rotation:'undecided' });
export function validateSkills(input) {
  const levels=input?.levels;
  if(!levels || Object.keys(levels).some(key=>!SKILLS.some(([id])=>key===id)) || !SKILLS.every(([key])=>Object.hasOwn(SKILL_LEVELS,levels[key]??(key==='autonomy'?'unobserved':null)))) throw Error('Confira as experiências selecionadas.');
  if(!Object.hasOwn(ROTATION_OPTIONS,input.rotation)) throw Error('Confira a experiência de rodízio.');
  const result={levels:Object.fromEntries(SKILLS.map(([key])=>[key,levels[key]??'unobserved'])),rotation:input.rotation};
  for(const key of ['strength','nextStep','goal','evidence']){
    const value=input[key]??(key==='evidence'?'':null);
    if(typeof value!=='string'||value.length>350) throw Error('Use até 350 caracteres em cada registro.');
    result[key]=value.trim();
  }
  return result;
}
export function suggestedPractice(input) {
  const clean=validateSkills(input);
  const next = SKILLS.find(([id])=>clean.levels[id]==='learning') || SKILLS.find(([id])=>clean.levels[id]==='unobserved');
  return next ? { title:next[1], description:next[2], station:next[3] } : {title:'Compartilhar o aprendizado',description:'Ajude um colega a experimentar uma habilidade diferente, ouvindo o que ele já sabe.',station:'Multidisciplinar'};
}

// Only a confirmed prior record is retained, not keystrokes or draft edits.
export const SKILL_HISTORY_LIMIT=12;
export function appendSkillHistory(previous) {
  if (!previous || !Number.isInteger(previous.revision) || previous.revision<1) return [];
  const history=Array.isArray(previous.history)?previous.history:[];
  const checkpoint={revision:previous.revision,updatedAt:previous.updatedAt??null,levels:previous.levels,evidence:previous.evidence??''};
  return [...history.slice(-(SKILL_HISTORY_LIMIT-1)),checkpoint];
}
export function skillHistoryDate(value) {
  try {
    const date=typeof value?.toDate==='function'?value.toDate():value?new Date(value):null;
    return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(date):'Data não registrada';
  } catch { return 'Data não registrada'; }
}
export function skillComparison(current, previous) {
  if(!previous?.levels)return [];
  return SKILLS.flatMap(([id,title])=>{
    const from=previous.levels[id]??'unobserved', to=current.levels[id]??'unobserved';
    return from===to || !Object.hasOwn(SKILL_LEVELS,from)||!Object.hasOwn(SKILL_LEVELS,to) ? []:[{id,title,from,to}];
  });
}
