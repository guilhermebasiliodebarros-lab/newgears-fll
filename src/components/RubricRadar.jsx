import { useMemo, useState } from 'react';
import { ArrowRight, CircleAlert, Link2, Radar, RefreshCw } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { buildRadarSource, radarRows, RADAR_TYPES, radarReferenceType, setRadarReference } from '../utils/rubricRadar';
import useRubricRadarSources from '../hooks/useRubricRadarSources';
import './RubricRadar.css';

const states={linked:'Registros localizados',saved:'Referências internas vinculadas',empty:'Sem evidência',manual:'Descrição ou link manual',missing:'Registro não localizado',unconfirmed:'Verificação parcial'};
export default function RubricRadar({plan,db,user,seasonId,generalSeason,tasks=[],tasksReady=true,canManage,editable,sourceOverride,onChange,onEdit,onNavigate,onConfigure,onChooseModels}) {
 const sourceState=useRubricRadarSources({db,user,seasonId,enabled:canManage&&!sourceOverride});
 const info=sourceOverride||sourceState;
 const sources=useMemo(()=>{
  if(!canManage)return [];
  const entries=[...(info.sources||[]),...(tasksReady?tasks:[]).map(raw=>buildRadarSource('task',raw,seasonId)).filter(Boolean)];
  return [...new Map(entries.map(source=>[source.ref,source])).values()].sort((a,b)=>b.date.localeCompare(a.date));
 },[info.sources,tasks,tasksReady,seasonId,canManage]);
 const [criterionFilter,setCriterionFilter]=useState('all'),[pickedCriterion,setPickedCriterion]=useState(''),[type,setType]=useState('all'),[search,setSearch]=useState(''),[message,setMessage]=useState('');
 const rows=radarRows(plan.criteria,sources,{technical:canManage,loaded:info.loaded,unavailable:[...(info.unavailable||[]),...(!tasksReady?['task']:[])],truncated:info.truncated});
 const shown=rows.filter(row=>criterionFilter==='all'||(criterionFilter==='gap'?['empty','missing','unconfirmed','manual'].includes(row.status):['linked','saved'].includes(row.status)));
 const selected=rows.find(row=>row.id===pickedCriterion);
 const sourceList=sources.filter(source=>(type==='all'||source.kind===type)&&(!search||[source.title,source.description,source.date,RADAR_TYPES[source.kind]?.label].join(' ').toLowerCase().includes(search.toLowerCase())));
 const linked=rows.filter(row=>row.status==='linked'||row.status==='saved').length;
 const gaps=rows.filter(row=>['empty','missing','unconfirmed'].includes(row.status)).length;
 const manual=rows.filter(row=>row.status==='manual').length;
 const link=(criterion,ref,checked)=>{
  setMessage('');
  try{const evidence=setRadarReference(criterion.evidence,ref,checked);onChange({...plan,criteria:plan.criteria.map(item=>item.id===criterion.id?{...item,evidence,status:item.status==='todo'&&checked?'doing':item.status==='done'&&!checked&&evidence.trim().length<8&&!item.evidenceUrl?'doing':item.status}:item)});setMessage(checked?'Referência incluída no rascunho. Confirme a relação com o critério e salve para a equipe.':'Referência removida do rascunho.');}
  catch(error){setMessage(error.message);}
 };
 const go=area=>{if(onNavigate)onNavigate(!generalSeason&&area==='engineering'?'strategy':area);};
 return <section className="ng-panel ng-radar" aria-labelledby="rubric-radar-title">
  <header className="ng-section-header"><div><p className="ng-eyebrow"><Radar size={17}/> Registro verificável · preparação interna</p><h3 id="rubric-radar-title">Radar de critérios e evidências</h3></div>{canManage&&<InterfaceButton onClick={info.refresh} disabled={info.loading}><RefreshCw size={15}/> Atualizar registros</InterfaceButton>}</header>
  <p className="ng-radar-copy">Modalidade: <strong>{plan.event.program||'Ainda não definida'}</strong>. O radar acompanha o que a equipe já registrou de verdade, sem atribuir notas, nível de rubrica ou aprovação automática. A relação entre critério e evidência é escolhida e validada pelo técnico.</p>
  {canManage&&!plan.event.program&&<button type="button" className="ng-text-link" onClick={onConfigure}>Definir modalidade quando confirmada<ArrowRight size={14}/></button>}
  <div className="ng-radar-metrics">{[['Critérios',rows.length],['Com referência',linked],['Com lacunas',gaps],['Somente relato/link',manual]].map(([name,count])=><div key={name}><span>{name}</span><strong>{count}</strong></div>)}</div>
  {canManage&&info.loading&&<p role="status">Consultando os registros privados da temporada…</p>}
  {canManage&&Boolean(info.truncated?.length)&&info.canLoadMore&&<InterfaceButton disabled={info.loading} onClick={info.loadMore}>Carregar mais registros</InterfaceButton>}
  {canManage&&Boolean(info.unavailable?.length||info.truncated?.length||!tasksReady)&&<p className="ng-radar-notice"><CircleAlert size={18}/> Consulta parcial: {info.unavailable?.length? `fontes não consultadas: ${info.unavailable.map(kind=>RADAR_TYPES[kind]?.label).join(', ')}. `:''}{info.truncated?.length?`Algumas fontes atingiram o limite de ${info.limit||40} registros. `:''}{!tasksReady?'Tarefas ainda não confirmadas. ':''}Sem confirmação, não considere a referência ausente como prova de perda. Abra a área original.</p>}
  {rows.length?<>
   <div className="ng-radar-filters" aria-label="Filtrar critérios">{[['all','Todos'],['gap','Para revisar'],['linked','Vinculados']].map(([id,label])=><button key={id} type="button" aria-pressed={criterionFilter===id} onClick={()=>setCriterionFilter(id)}>{label}</button>)}</div>
   <div className="ng-radar-rows">{shown.map(row=><article key={row.id} className="ng-radar-row"><div><span className="ng-radar-status" data-state={row.status}>{states[row.status]}</span><h4>{row.title}</h4><p>{row.references.length? `${row.references.length} referência(s)${canManage&&info.loaded?` · ${row.verified.length} localizada(s)`:''}`:row.status==='manual'?'Confirme a origem do relato/link antes de apresentá-lo.':'Vincule um registro real ou produza a evidência faltante.'}</p>{row.notes&&<p className="ng-radar-notes">{row.notes}</p>}{row.references.length>0&&<div className="ng-radar-ref-list">{row.references.map(ref=>{const item=sources.find(s=>s.ref===ref); const kind=radarReferenceType(ref);return <div key={ref}><Link2 size={14}/><span>{item?item.title:RADAR_TYPES[kind]?.label}{item?.date?` · ${item.date}`:''}</span>{item&&onNavigate&&<button type="button" className="ng-text-link" onClick={()=>go(item.area)}>Abrir área</button>}{editable&&<button type="button" className="ng-text-link" onClick={()=>link(row,ref,false)}>Remover vínculo</button>}</div>})}</div>}</div>
    {editable&&<div className="ng-radar-row-actions"><InterfaceButton aria-pressed={pickedCriterion===row.id} onClick={()=>{setPickedCriterion(pickedCriterion===row.id?'':row.id);setSearch('')}}><Link2 size={15}/>{pickedCriterion===row.id?'Fechar seleção':'Vincular evidência'}</InterfaceButton><button type="button" className="ng-text-link" onClick={()=>onEdit(row)}>Editar critério</button></div>}
   </article>)}</div>
   {shown.length===0&&<p>Nenhum critério neste filtro.</p>}
  </>:<div className="ng-radar-empty"><p>Adicione critérios internos antes de vincular evidências reais. Não há uma rubrica oficial presumida para a próxima temporada.</p>{editable&&<InterfaceButton onClick={onChooseModels}>Ver modelos de preparação, inclusive FLL</InterfaceButton>}</div>}
  {editable&&selected&&<section className="ng-radar-picker" aria-label="Selecionar evidência do critério"><h4>Vincular a: {selected.title}</h4><p>Escolha registros que realmente sustentam o critério. Os textos, fotos e identidades originais permanecem na área privada. O plano compartilhado recebe apenas uma referência.</p>
   <div className="ng-radar-controls"><label>Tipo de registro<select value={type} onChange={e=>setType(e.target.value)}><option value="all">Todos os tipos</option>{Object.entries(RADAR_TYPES).map(([value,{label}])=><option key={value} value={value}>{label}</option>)}</select></label><label>Buscar registros<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nome, data, resultado…" /></label></div>
   <div className="ng-radar-source-list">{sourceList.map(source=><div key={source.ref}><label><input type="checkbox" checked={selected.references.includes(source.ref)} onChange={e=>link(selected,source.ref,e.target.checked)}/><span><small>{RADAR_TYPES[source.kind].label} {source.date&&` · ${source.date}`}</small><strong>{source.title}</strong>{source.description&&<span>{source.description}</span>}{source.flags.length>0&&<em>{source.flags.join(' · ')}</em>}</span></label><button type="button" className="ng-text-link" onClick={()=>go(source.area)}>Abrir área<ArrowRight size={13}/></button></div>)}</div>
   {!sourceList.length&&<p>Nenhum registro elegível nesta busca. {info.loading?'A consulta ainda está em andamento.':'Abra a área original para registrar evidências reais.'}</p>}
   <div className="ng-radar-shortcuts">{[['engineering','Oficina de engenharia'],['overview','Treinos e fotos'],['kanban','Kanban'],['logbook','Diário'],['weekly_reports','Relatórios']].map(([area,label])=><button key={area} type="button" className="ng-text-link" onClick={()=>go(area)}>{label}<ArrowRight size={13}/></button>)}</div>
  </section>}
  <p role="status" aria-live="polite" className="ng-radar-copy">{message}</p>
 </section>;
}
