export const SKILLS = [
  ['build','Montagem e mecânica','Construir, desmontar e melhorar mecanismos.','Engenharia'],
  ['code','Programação','Experimentar a lógica e explicar o código.','Engenharia'],
  ['test','Testes e investigação','Repetir testes e aprender com as tentativas.','Engenharia'],
  ['research','Pesquisa e criatividade','Pesquisar problemas e testar ideias.','Inovação'],
  ['present','Comunicação','Explicar o trabalho e escutar perguntas.','Gestão'],
  ['collaborate','Colaboração','Ouvir, compartilhar e ajudar o grupo.','Gestão'],
  ['initiative','Iniciativa e organização','Combinar próximos passos e registrar avanços.','Gestão'],
];
export const SKILL_LEVELS = { unobserved:'A explorar', learning:'Estou praticando', confident:'Consigo explicar', sharing:'Posso compartilhar' };
export const ROTATION_OPTIONS = { undecided:'A combinar com o técnico', 'Engenharia':'Engenharia', 'Inovação':'Inovação', 'Gestão':'Gestão', 'Multidisciplinar':'Multidisciplinar' };
export const emptySkills = () => ({ levels:Object.fromEntries(SKILLS.map(([key])=>[key,'unobserved'])), strength:'', nextStep:'', goal:'', rotation:'undecided' });
export function validateSkills(input) {
  const levels=input?.levels;
  if(!levels || Object.keys(levels).length!==SKILLS.length || !SKILLS.every(([key])=>Object.hasOwn(SKILL_LEVELS,levels[key]))) throw Error('Confira as experiências selecionadas.');
  if(!Object.hasOwn(ROTATION_OPTIONS,input.rotation)) throw Error('Confira a experiência de rodízio.');
  const result={levels:Object.fromEntries(SKILLS.map(([key])=>[key,levels[key]])),rotation:input.rotation};
  for(const key of ['strength','nextStep','goal']){
    if(typeof input[key]!=='string'||input[key].length>350) throw Error('Use até 350 caracteres em cada registro.');
    result[key]=input[key].trim();
  }
  return result;
}
export function suggestedPractice(input) {
  const clean=validateSkills(input);
  const next = SKILLS.find(([id])=>clean.levels[id]==='learning') || SKILLS.find(([id])=>clean.levels[id]==='unobserved');
  return next ? { title:next[1], description:next[2], station:next[3] } : {title:'Compartilhar o aprendizado',description:'Ajude um colega a experimentar uma habilidade diferente, ouvindo o que ele já sabe.',station:'Multidisciplinar'};
}
