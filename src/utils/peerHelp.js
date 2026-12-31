export const HELP_TOPICS={build:'Montagem e mecânica',code:'Programação',test:'Testes',research:'Inovação e pesquisa',present:'Apresentação',collaborate:'Organização e colaboração'};
export const HELP_STATES={requested:'Pedido aberto',scheduled:'Dupla combinada',reviewed:'Acompanhamento concluído',cancelled:'Encerrado sem conclusão'};
export const LEARNER_REFLECTIONS={practiced:'Pratiquei com apoio',repeated:'Consegui repetir a experiência',explained:'Consegui explicar o que fiz',next:'Quero praticar novamente',skip:'Prefiro não registrar agora'};
export const MENTOR_REFLECTIONS={explained:'Pratiquei explicar uma ideia',listened:'Aprendi a ouvir outras soluções',tested:'Aprendi com os testes em dupla',next:'Quero praticar mais como orientar',skip:'Prefiro não registrar agora'};
export const peerHelpId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
export const peerHelpDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
export const peerHelpVisible=(record,owner,coach)=>coach||record.learnerId===owner||record.mentorId===owner;
export function newPeerHelp({seasonId,learner,topic,goal,stamp}){
  const text=typeof goal==='string'?goal.trim():'';
  if(!peerHelpId(seasonId)||!peerHelpId(learner?.id)||typeof learner.name!=='string'||!learner.name.trim()||learner.name.length>120||learner.status==='inactive'||!Object.hasOwn(HELP_TOPICS,topic)||text.length<3||text.length>240)throw Error('Escolha um tema e descreva a meta técnica (3 a 240 caracteres).');
  return {seasonId,learnerId:learner.id,learnerName:learner.name,topic,goal:text,status:'requested',mentorId:'',mentorName:'',practiceDate:'',learnerReflection:'',mentorReflection:'',revision:1,createdAt:stamp,updatedAt:stamp};
}
export function revisePeerHelp(before,{action,mentor,practiceDate,reflection,coach,owner,stamp}){
  if(!before||!peerHelpVisible(before,owner,coach))throw Error('Este registro não está disponível.');
  const next={...before,revision:before.revision+1,updatedAt:stamp};
  if(action==='assign'&&coach&&before.status==='requested'){
    if(!peerHelpId(mentor?.id)||mentor.id===before.learnerId||mentor.status==='inactive'||typeof mentor.name!=='string'||!mentor.name.trim()||mentor.name.length>120||!peerHelpDate(practiceDate))throw Error('Escolha outro integrante ativo e uma data de prática.');
    return {...next,status:'scheduled',mentorId:mentor.id,mentorName:mentor.name,practiceDate};
  }
  if(action==='reflect'&&!coach&&before.status==='scheduled'){
    if(owner===before.learnerId&&!before.learnerReflection&&Object.hasOwn(LEARNER_REFLECTIONS,reflection))return {...next,learnerReflection:reflection};
    if(owner===before.mentorId&&!before.mentorReflection&&Object.hasOwn(MENTOR_REFLECTIONS,reflection))return {...next,mentorReflection:reflection};
  }
  if(action==='review'&&coach&&before.status==='scheduled')return {...next,status:'reviewed'};
  if(action==='cancel'&&((coach&&['requested','scheduled'].includes(before.status))||(!coach&&before.status==='requested'&&owner===before.learnerId)))return {...next,status:'cancelled'};
  throw Error('Esta ação não está disponível neste registro.');
}
