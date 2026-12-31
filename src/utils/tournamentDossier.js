import { buildRadarSource, radarRef, radarRows, radarReferenceType, RADAR_TYPES } from './rubricRadar.js';
import { evidenceMissing, evidencePhoto } from './engineeringEvidence.js';
import { recordDay } from './workspaceRecords.js';
import { taskHasRhythmEvidence } from './seasonRhythm.js';
import { validDate } from './teamProcesses.js';
import { buildDossierMissionCharts, missionChartStatus, missionChartSummary, missionChartTimeSummary, missionChartConsistency, testSeconds, DOSSIER_TEST_WINDOW } from './dossierMissionCharts.js';

const clean = value => typeof value === 'string' ? value.trim() : '';
const short = (value, size = 220) => clean(value).slice(0,size);
export const DOSSIER_PHOTO_LIMIT = 12;
export const DOSSIER_PHOTO_BUDGET = 8_000_000;
export const photoForDossier = value => typeof value === 'string' && value.length < 1_100_000 && evidencePhoto(value) ? value : '';
const isTechnicalKind = kind => ['robot','attachment','prototype','decision','code','test'].includes(kind);

// Explicit, limited projection. Do not copy authors, student ids, report file names,
// diary text, review feedback, full code, raw document ids, external URLs or recipients.
export function buildDossierSource(kind, raw, seasonId) {
 if (!raw || !seasonId || raw.seasonId !== seasonId || !clean(raw.id)) return null;
 if (kind === 'presentation') {
  if (!raw.presentation) return null;
  return {kind,ref:radarRef(kind,raw.path||raw.id),title:'Apresentação diária',date:recordDay(raw.date),area:'overview',
   presentationState:raw.review?.decision==='validated'?'validated':raw.review?.decision==='retry'?'retry':raw.presentedAt?'presented':'submitted',flags:[],details:[],gaps:[]};
 }
 if (!Object.hasOwn(RADAR_TYPES,kind)) return null;
 const radar=buildRadarSource(kind,raw,seasonId);
 const base={ref:radar?.ref||radarRef(kind,raw.path||raw.id),kind,date:recordDay(raw.date||raw.reportDate||raw.completedAt||raw.updatedAt||raw.createdAt),
  area:RADAR_TYPES[kind].area,title:RADAR_TYPES[kind].label,flags:[],details:[],gaps:[],eligible:Boolean(radar)};
 if(kind==='robot'||kind==='attachment') {
  return {...base,title:[short(raw.name,110),short(raw.version,40)].filter(Boolean).join(' · ')||'Versão sem identificação',details:[['Mudança',short(raw.changes,1200)],['Resultado do teste',short(raw.testResult,1000)]].filter(([,v])=>v),
   photo:photoForDossier(raw.image),gaps:evidenceMissing(raw),flags:radar?.flags||[]};
 }
 if(kind==='decision') {
  return {...base,title:short(raw.decision,180)||'Decisão sem título',details:[['Motivo',short(raw.reason,500)],['Hipótese',short(raw.hypothesis,400)],['Alternativa',short(raw.alternative,400)],['Versão',short(raw.version,140)],['Resultado',short(raw.result,500)],['Evidência registrada',short(raw.evidence,300)],['Próximo passo',short(raw.nextStep,300)]].filter(([,v])=>v),
   gaps:[!clean(raw.result)&&'resultado observado',!clean(raw.evidence)&&'referência de evidência'].filter(Boolean),flags:radar?.flags||[]};
 }
 if(kind==='prototype') {
  return {...base,title:radar?.title||'Protótipo sem identificação',details:[['Mudança',short(raw.improvement,500)],['Resultado',short(raw.result,500)],['Próximo passo',short(raw.nextStep,300)]].filter(([,v])=>v),
   photo:photoForDossier(raw.photo),gaps:[!clean(raw.version)&&'versão',!clean(raw.result)&&'resultado',!photoForDossier(raw.photo)&&'foto disponível'].filter(Boolean),flags:radar?.flags||[]};
 }
 if(kind==='code'||kind==='test') {
  if(!radar)return null;
  return {...base,title:kind==='test'?'Tentativa registrada':radar.title,details:radar.description?[['Registro',radar.description]]:[],flags:radar.flags||[],photo:kind==='code'?photoForDossier(raw.image):''};
 }
 if(kind==='training'){
  if(!radar)return null;
  // No private training text or student identification leaves the source area.
  return {...base,title:'Registro de treino',flags:['Registro localizado; foto a conferir na origem'],photoPath:short(raw.photoPath,500),photo:photoForDossier(raw.photo)};
 }
 if(!radar)return null;
 return {...base,flags:[kind==='task'?'Tarefa com registro':kind==='document'?'Documento localizado; conteúdo não incluído':'Diário localizado; conteúdo não incluído']};
}

export const DOSSIER_GROUPS = [
 {id:'engineering',label:'Robôs, garras e versões',kinds:['robot','attachment']},
 {id:'decisions',label:'Diário de decisões',kinds:['decision']},
 {id:'innovation',label:'Protótipos de inovação',kinds:['prototype']},
 {id:'tests',label:'Testes e programação',kinds:['test','code']},
 {id:'records',label:'Treinos, diário, tarefas e relatórios',kinds:['training','diary','document','task']},
];
const scoped = (rows,seasonId) => (Array.isArray(rows)?rows:[]).filter(row=>row && row.seasonId===seasonId && clean(row.id));
const countSource = (kind,list)=>list.filter(item=>item.kind===kind).length;

export function buildTournamentDossier({plan, sourceInfo, tasks, tasksReady, seasonId, seasonName, today, planVersion, draftPending=false, sourceUncertain=false,officialVersion,officialVersionReady,missionTestSnapshot}){
 const info=sourceInfo||{};
 const unavailable=[...new Set([...(info.unavailable||[]),...(!tasksReady?['task']:[])])];
 const truncated=[...new Set(info.truncated||[])];
 const loaded=info.loaded===true;
 // Existing demo/fixture sources can be summary-only. Do not turn an unconfirmed
 // source into a complete collection, or present raw student details from a fixture.
 const base=loaded?(info.dossierSources||info.sources||[]).filter(item=>item&&item.ref&&item.kind).map(item=>item.details?item:{
  ref:item.ref,kind:item.kind,title:RADAR_TYPES[item.kind]?.label||'Registro',date:item.date||'',area:item.area,flags:[],details:[],gaps:[],eligible:true
 }):[];
 if(tasksReady)for(const task of scoped(tasks,seasonId)){
  const source=buildDossierSource('task',task,seasonId);
  if(source)base.push(source);
 }
 const sources=[...new Map(base.map(item=>[item.ref,item])).values()].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(a.title).localeCompare(String(b.title),'pt-BR'));
 const index=new Map(sources.map(source=>[source.ref,source]));
 const criteria=radarRows(plan.criteria,sources.filter(row=>row.eligible!==false),{technical:true,loaded,unavailable,truncated}).map(row=>{
  return {id:row.id,title:row.title,planStatus:row.status,completed:plan.criteria.find(c=>c.id===row.id)?.status==='done',
   // Manual evidence links may contain credentials. We report presence only.
   manual:Boolean(row.notes||row.evidenceUrl),refs:row.references.map(ref=>({ref,kind:radarReferenceType(ref),found:row.verified.includes(ref),title:index.get(ref)?.title||RADAR_TYPES[radarReferenceType(ref)]?.label||'Registro'})),
  };
 });
 const complete=criteria.filter(row=>row.completed&&row.planStatus==='linked').length;
 const selectedTasks=tasksReady?scoped(tasks,seasonId):null;
 const uniqueTasks=selectedTasks?[...new Map(selectedTasks.map(row=>[row.id,row])).values()]:null;
 const taskState=uniqueTasks?{total:uniqueTasks.length,done:uniqueTasks.filter(row=>row.status==='done'&&taskHasRhythmEvidence(row)).length,
  pending:uniqueTasks.filter(row=>row.status!=='done'||!taskHasRhythmEvidence(row)).length,
  overdue:uniqueTasks.filter(row=>(row.status!=='done'||!taskHasRhythmEvidence(row))&&validDate(recordDay(row.dueDate))&&recordDay(row.dueDate)<today).length,
  missing:uniqueTasks.filter(row=>row.status==='done'&&!taskHasRhythmEvidence(row)).length}:null;
 const groups=DOSSIER_GROUPS.map(group=>({...group,rows:sources.filter(row=>group.kinds.includes(row.kind)),
  partial:!loaded||group.kinds.some(kind=>unavailable.includes(kind)||truncated.includes(kind)),
  count:loaded?group.kinds.reduce((total,kind)=>total+countSource(kind,sources),0):null}));
 const presentationRows=sources.filter(row=>row.kind==='presentation');
 const presentations=loaded&&!unavailable.includes('training')?{total:presentationRows.length,submitted:presentationRows.filter(row=>row.presentationState==='submitted').length,
  presented:presentationRows.filter(row=>row.presentationState==='presented').length,validated:presentationRows.filter(row=>row.presentationState==='validated').length,
  retry:presentationRows.filter(row=>row.presentationState==='retry').length,partial:truncated.includes('training')||!info.dossierSources}:null;
 const event={name:short(plan.event.name,120),program:short(plan.event.program,100),date:recordDay(plan.event.date),location:short(plan.event.location,180),category:short(plan.event.category,80),rulebookLinked:Boolean(plan.event.rulebookUrl&&plan.event.rulebookVersion),rulebookVersion:short(plan.event.rulebookVersion,80)};
 const pit=plan.pit.map(item=>({title:item.title,checked:item.checked}));
 const schedule=plan.schedule.map(item=>({title:item.title,at:item.at,location:item.location})).sort((a,b)=>a.at.localeCompare(b.at));
 const version = officialVersion && officialVersionReady === true ? {revision:officialVersion.revision,action:officialVersion.action,at:officialVersion.at,robot:officialVersion.robot.name+" · "+officialVersion.robot.version,grippers:officialVersion.grippers.map(row=>row.name+" · "+row.version),pending:[officialVersion.robot,...officialVersion.grippers].some(row=>!row.complete)} : null;
 const missionCharts=buildDossierMissionCharts(missionTestSnapshot,seasonId);
 const gaps=[
  ...(missionTestSnapshot!==undefined&&!missionCharts.ready?["Testes do robô: consulta não confirmada."]:missionCharts.partial&&missionCharts.ready?["Testes do robô: consulta parcial."]:missionCharts.ready&&!missionCharts.series.length?["Registrar testes com resultados medidos na Central de Testes."]:[]),
  ...(officialVersionReady===false?["Configuração oficial: consulta não confirmada."]:officialVersionReady===true&&!version?["Definir a configuração oficial do robô e garras na Oficina."]:version?.action==='reopen'?["Configuração oficial reaberta; confirmar nova revisão antes do torneio."]:version?.pending?["Configuração oficial com evidências pendentes."]:[]),
  ...(!event.program||!event.date||!event.location?['Definir modalidade, data e local confirmados.']:[]),
  ...(!event.rulebookLinked?['Vincular regulamento e versão quando publicado.']:[]),
  ...(!criteria.length?['Definir critérios internos de preparação.']:criteria.length>complete?[`${criteria.length-complete} critério(s) sem conclusão com referência localizada; conferir origem e relação no radar.`]:[]),
  ...(!loaded?['Registros da temporada ainda não consultados.']:[]),
  ...(unavailable.length?['Há fontes não consultadas. Atualize ou abra a área original.']:[]),
  ...(truncated.length?['A consulta atingiu o limite em algumas fontes; o inventário não está completo.']:[]),
  ...(!taskState?['Metas do Kanban ainda não confirmadas.']:taskState.pending?[`${taskState.pending} meta(s) pendentes, ${taskState.overdue} com prazo passado e ${taskState.missing} concluída(s) sem evidência.`]:[]),
  ...(pit.some(item=>!item.checked)?[`${pit.filter(item=>!item.checked).length} item(ns) do pit ainda não conferido(s).`]:[]),
  ...(!schedule.length?['Organizar a programação do evento.']:[]),
  ...groups.filter(group=>group.rows.some(row=>row.gaps?.length)).map(group=>`${group.label}: ${group.rows.filter(row=>row.gaps?.length).length} registro(s) incompleto(s).`),
  ...(!presentations?['Apresentações diárias não confirmadas nesta consulta.']:!presentations.total?['Nenhuma apresentação diária localizada; registre os ensaios na área de treino.']:[]),
 ];
 return {seasonName:short(seasonName,120),today:recordDay(today),event,planVersion, draftPending,partial:!loaded||unavailable.length>0||truncated.length>0||sourceUncertain||officialVersionReady===false||(missionTestSnapshot!==undefined&&missionCharts.partial),version,officialVersionReady,missionCharts,
  unavailable,truncated,groups,sources,criteria,complete,taskState,presentations,pit,schedule,gaps};
}

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dt=value=>validDate(value)?value.split('-').reverse().join('/'):'Não informado';
export function dossierHtml(dossier,{selectedPhotos={},includeTechnicalDetails=false,includeMissionCharts=false}={}){
 const e=escape;
 const allowedPhotos={};let total=0,count=0;
 for(const row of dossier.sources){const photo=photoForDossier(selectedPhotos[row.ref]);if(photo&&count<DOSSIER_PHOTO_LIMIT&&total+photo.length<=DOSSIER_PHOTO_BUDGET){allowedPhotos[row.ref]=photo;count++;total+=photo.length;}}
 const headings=dossier.groups.map(group=>{
  const records=group.rows;
  return `<section><h2>${e(group.label)}</h2><p>${group.count==null?'Consulta não confirmada':group.count+' registro(s) localizado(s)'}${group.partial?' · consulta parcial':''}.</p>${
   records.length?records.map(row=>{
    const technical=includeTechnicalDetails&&isTechnicalKind(row.kind);
    const title=technical?row.title:RADAR_TYPES[row.kind]?.label||'Registro';
    const photo=allowedPhotos[row.ref];
    return `<article><h3>${e(title)} · ${e(dt(row.date))}</h3><p>${e(RADAR_TYPES[row.kind]?.label||'Registro')}${row.gaps?.length?' · Falta: '+e(row.gaps.join(', ')):''}</p>${technical?(row.details||[]).map(([label,value])=>`<p><b>${e(label)}:</b> ${e(value)}</p>`).join(''):''}${photo?`<figure><img src="${e(photo)}" alt="Foto técnica selecionada"><figcaption>Foto selecionada e revisada pelo técnico.</figcaption></figure>`:''}</article>`;
   }).join(''):'<p>Sem registros localizados nesta consulta.</p>'}</section>`;
 }).join('');
 const charts=dossier.missionCharts||{ready:false,partial:true,series:[]};
 const chartHtml=includeMissionCharts&&charts.ready?charts.series.map(row=>`<article><h3>${includeTechnicalDetails?e([row.code,row.name].filter(Boolean).join(' · ')):'Série '+row.number}</h3>${includeTechnicalDetails?`<p>${e(row.configuration)}</p>`:''}<p><b>Taxa de acerto: ${row.rate===null?'—':row.rate+'%'}</b> · ${e(missionChartSummary(row))}</p>${row.rate===null?'':`<div class="test-track"><i style="width:${row.rate}%"></i></div>`}<p>${e(missionChartTimeSummary(row))} · Meta interna: ${row.target===null?'não definida':e(testSeconds(row.target))}.</p>${row.history.length?`<p>Até ${DOSSIER_TEST_WINDOW} tentativas válidas mais recentes, em ordem cronológica. Escala: 0–${e(testSeconds(row.scale))}.</p><div class="test-rows">${row.history.map(attempt=>`<div class="test-row"><span>#${attempt.number} · ${e(dt(attempt.date))}</span><span class="test-track"><i class="${attempt.outcome==='failure'?'failure':''}" style="width:${attempt.width}%"></i>${row.target!==null?`<b style="left:${100*row.target/row.scale}%"></b>`:''}</span><span>${e(testSeconds(attempt.seconds))} · ${attempt.outcome==='success'?'Acerto':'Falha'}</span></div>`).join('')}</div>${row.target===null?'':'<p>Traço vertical: meta interna de tempo.</p>'}`:''}<p><b>Consistência:</b> ${e(missionChartConsistency(row))}</p>${row.causes.length?`<p>Causas prováveis de falha: ${e(row.causes.map(c=>c.label+': '+c.count).join('; '))}.</p>`:''}</article>`).join(''):'';
 const title='NEW GEARS · DOSSIÊ DO TORNEIO';
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${title}</title><style>
 .test-track{display:block;position:relative;height:13px;background:#e9f0f8;border:1px solid #b7c9de;border-radius:3px;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}.test-track i{display:block;height:100%;background:#315c9b}.test-track i.failure{background:#b76b19}.test-track b{position:absolute;top:0;bottom:0;border-left:2px solid #222;transform:translateX(-1px)}.test-rows{display:grid;gap:4px}.test-row{display:grid;grid-template-columns:minmax(95px,auto) minmax(35px,1fr) minmax(95px,auto);align-items:center;gap:8px;font-size:11px}.test-row>span:last-child{text-align:right} @page{size:A4;margin:16mm}*{box-sizing:border-box}body{font:14px/1.55 system-ui,sans-serif;color:#152643;background:white;max-width:880px;margin:auto;padding:20px}h1{font-size:26px;color:#132a51;line-height:1.2}h2{font-size:19px;border-bottom:2px solid #d5e0ed;padding-bottom:5px;margin-top:28px}h3{font-size:15px;margin:0}article{padding:12px 0;border-bottom:1px solid #d5e0ed;break-inside:avoid}p{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}figure{margin:10px 0;break-inside:avoid}img{display:block;max-width:100%;max-height:350px}li{margin:6px 0;overflow-wrap:anywhere}.notice{padding:12px;background:#e9f0f8;border-left:4px solid #365887}@media print{body{padding:0;max-width:none}h2{break-after:avoid}img{max-height:80mm}}
 </style></head><body><h1>${title}</h1><p><b>Documento interno do técnico · ${e(dossier.seasonName||'Temporada atual')}</b></p><p>Data de geração: ${e(dt(dossier.today))} · ${dossier.planVersion?'Plano recebido · revisão '+e(dossier.planVersion):'Sem plano confirmado · modelo interno'}</p><p class="notice">${dossier.partial?'Consulta parcial: registros podem estar ausentes ou não confirmados. ':''}${dossier.draftPending?'Existe rascunho não salvo, excluído desta exportação. ':''}Este dossiê é um roteiro de revisão, não uma comprovação oficial de prontidão. Não contém listas de alunos, avaliações individuais, arquivos de relatórios nem links privados. Revise as fotos e textos antes de qualquer uso externo.</p>
 <section><h2>Identificação do desafio</h2><p>${e(dossier.event.name)} · ${e(dossier.event.program||'Modalidade a definir')}</p><p>Data: ${e(dt(dossier.event.date))} · Local: ${e(dossier.event.location||'A definir')} · Categoria: ${e(dossier.event.category||'A definir')}</p><p>Regulamento: ${dossier.event.rulebookLinked?'versão '+e(dossier.event.rulebookVersion):'A definir'}</p></section>
 <section><h2>Configuração oficial de competição</h2><p>${dossier.officialVersionReady===false?'Consulta não confirmada.':dossier.version?e(dossier.version.action==='freeze'?'Congelada':'Reaberta')+' · revisão '+e(dossier.version.revision)+(dossier.version.pending?' · evidências pendentes':''):'Sem configuração oficial nesta consulta.'}</p>${dossier.version&&includeTechnicalDetails?`<p>Robô: ${e(dossier.version.robot)}</p><p>Garras: ${e(dossier.version.grippers.join('; ')||'Nenhuma selecionada')}</p>`:''}</section>
 <section><h2>Desempenho dos testes do robô</h2><p>${e(missionChartStatus(charts))}</p><p>Indicadores internos, não pontuação oficial. Configurações distintas permanecem separadas; anulações excluídas.</p>${chartHtml||(!charts.ready?'':includeMissionCharts?'':'<p>Gráficos não selecionados para exportação.</p>')}</section>
 <section><h2>O que falta revisar</h2>${dossier.gaps.length?'<ul>'+dossier.gaps.map(g=>'<li>'+e(g)+'</li>').join('')+'</ul>':'<p>Nenhuma lacuna detectada nos registros consultados. Confira a origem dos documentos e o regulamento.</p>'}</section>
 <section><h2>Radar de critérios e evidências</h2><p>${dossier.complete}/${dossier.criteria.length} concluídos com referência localizada nesta consulta (não é nota oficial).</p>${dossier.criteria.map(row=>`<article><h3>${e(row.title)}</h3><p>${row.completed?'Marcado como concluído':'Ainda não concluído'} · ${e(DOSSIER_STATES[row.planStatus]||'Verificar origem')}</p>${row.manual?'<p>Descrição ou link informado pelo técnico; conferir na origem.</p>':''}${row.refs.map(ref=>`<p>${e(RADAR_TYPES[ref.kind]?.label||'Registro')}: ${ref.found?'localizado':'não confirmado'}</p>`).join('')}</article>`).join('')}</section>
 <section><h2>Metas e apresentação</h2><p>${dossier.taskState?`${dossier.taskState.done}/${dossier.taskState.total} metas concluídas com registro; ${dossier.taskState.overdue} com prazo passado.`:'Tarefas não confirmadas.'}</p><p>${dossier.presentations?`${dossier.presentations.total} apresentações diárias localizadas; ${dossier.presentations.validated} validações registradas${dossier.presentations.partial?' (consulta parcial)':''}. Não são notas de torneio.`:'Apresentações diárias não confirmadas.'} Registros locais de ensaios devem ser conferidos na área original.</p></section>
 ${headings}
 <section><h2>Checklist do pit</h2><ul>${dossier.pit.map(item=>`<li>${item.checked?'✓':'□'} ${e(item.title)}</li>`).join('')}</ul><h2>Programação</h2>${dossier.schedule.map(item=>`<p>${e(item.at.replace('T',' '))} · ${e(item.title)} · ${e(item.location||'Local a definir')}</p>`).join('')||'<p>A definir.</p>'}</section>
 <p><b>New Gears</b> · arquivo local, sem conexão externa. Abra o arquivo e use Imprimir / Salvar como PDF no navegador.</p></body></html>`;
}
export const DOSSIER_STATES={linked:'Referência localizada',saved:'Referência ainda não verificada',empty:'Sem evidência',manual:'Descrição/link manual',missing:'Registro não localizado',unconfirmed:'Verificação parcial'};
