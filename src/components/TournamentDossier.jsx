import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Camera, ClipboardList, Download, FileText, Flag, LockKeyhole, RefreshCw, ShieldCheck } from 'lucide-react';
import { doc, getDocFromServer } from 'firebase/firestore';
import { InterfaceButton } from './InterfacePrimitives';
import useRubricRadarSources from '../hooks/useRubricRadarSources';
import useDossierMissionTests from '../hooks/useDossierMissionTests';
import DossierMissionCharts from './DossierMissionCharts';
import { RADAR_TYPES } from '../utils/rubricRadar';
import { buildTournamentDossier, dossierHtml, DOSSIER_STATES, DOSSIER_PHOTO_LIMIT, DOSSIER_PHOTO_BUDGET, photoForDossier } from '../utils/tournamentDossier';
import { showDay, teamDay } from '../utils/seasonManagement';
import { downloadBlob } from '../utils/download';
import './TournamentDossier.css';

const sourceLabel=kind=>RADAR_TYPES[kind]?.label||'Registro';
const formatDate=value=>showDay(value)||'Sem data informada';

function DossierPhoto({row,db,user,seasonId,selected,onSelect}){
 const [photo,setPhoto]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const review=async()=>{
  setError('');
  if(photo){setPhoto('');return;}
  if(row.photo){setPhoto(row.photo);return;}
  if(!db||user?.type!=='admin'||!seasonId||!row.photoPath)return;
  const path=row.photoPath.split('/');
  if(path.length!==6||path[0]!=='seasonManagement'||path[1]!==seasonId||path[2]!=='trainingAssessments'||path[4]!=='photos'||!['first','second','result'].includes(path[5])){setError('Origem da foto inválida. Abra o treino correspondente.');return;}
  setBusy(true);
  try{
   const result=await getDocFromServer(doc(db,...path));const value=photoForDossier(result.data()?.photo);
   if(live.current){if(value)setPhoto(value);else setError('Foto não localizada ou indisponível. Confira na origem.');}
  }catch{if(live.current)setError('Não foi possível consultar a foto. Confira na origem.');}
  finally{if(live.current)setBusy(false);}
 };
 return <div className="ng-dossier-photo">
  <InterfaceButton disabled={busy} onClick={review}><Camera size={15}/>{busy?'Consultando foto…':photo?'Ocultar foto':'Revisar foto'}</InterfaceButton>
  {selected&&<span className="ng-dossier-pill" data-tone="ok">Selecionada</span>}
  {error&&<p role="status">{error}</p>}
  {photo&&<><img src={photo} alt="Foto técnica para revisão"/><p>Inclua apenas fotos do equipamento ou do trabalho técnico. Não inclua rostos, nomes, crachás ou informações pessoais.</p>
  <label className="ng-dossier-check"><input type="checkbox" checked={selected} onChange={event=>onSelect(row,event.target.checked?photo:'')}/> Revisei esta foto e desejo incluí-la no arquivo.</label></>}
  {selected&&!photo&&<button className="ng-text-link" type="button" onClick={()=>onSelect(row,'')}>Remover foto selecionada</button>}
 </div>;
}

function SourceCard({row,db,user,seasonId,selectedPhotos,onSelect,onNavigate}){
 return <article className="ng-dossier-record">
  <div className="ng-dossier-record-title"><div><span>{sourceLabel(row.kind)} · {formatDate(row.date)}</span><h4>{row.title}</h4></div>
   {row.gaps?.length>0&&<span className="ng-dossier-pill" data-tone="warn">Incompleto</span>}
  </div>
  {row.details?.length>0&&<dl>{row.details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
  {row.gaps?.length>0&&<p className="ng-dossier-gap">Falta: {row.gaps.join(', ')}.</p>}
  {row.flags?.length>0&&<p className="ng-dossier-muted">{row.flags.join(' · ')}</p>}
  {(row.photo||row.photoPath)&&<DossierPhoto key={row.ref} {...{row,db,user,seasonId,onSelect}} selected={Boolean(selectedPhotos[row.ref])}/>}
  {row.area&&onNavigate&&<button type="button" className="ng-text-link" onClick={()=>onNavigate(row.area)}>Abrir origem <ArrowRight size={14}/></button>}
 </article>;
}

export default function TournamentDossier({db,user,seasonId,seasonName,today=teamDay(),plan,planVersion,draftPending,sourceUncertain=false,tasks,tasksReady,sourceOverride,canManage,generalSeason,onNavigate,onSection,officialVersion,officialVersionReady,missionTestPreview}){
 const infoFromServer=useRubricRadarSources({db,user,seasonId,enabled:canManage&&!sourceOverride,forDossier:true});
 const info=sourceOverride||infoFromServer;
 const testQuery=useDossierMissionTests({db,user:missionTestPreview?{type:'admin',uid:'demo-coach'}:user,seasonId,enabled:canManage,store:missionTestPreview});
 const navigate=area=>onNavigate?.(!generalSeason&&area==='engineering'?'strategy':area);
 const [selectedPhotos,setSelectedPhotos]=useState({}),[includeTechnicalDetails,setIncludeTechnicalDetails]=useState(false),[reviewed,setReviewed]=useState(false),[includeMissionCharts,setIncludeMissionCharts]=useState(false),[reviewedTestRevision,setReviewedTestRevision]=useState(null),[message,setMessage]=useState('');
 const [filter,setFilter]=useState('all'),[showAll,setShowAll]=useState({});
 const report=buildTournamentDossier({plan,sourceInfo:info,tasks,tasksReady,seasonId,seasonName,today,planVersion,draftPending,sourceUncertain,officialVersion,officialVersionReady,missionTestSnapshot:testQuery.snapshot??{ready:false}});
 const testRevision=JSON.stringify([report.missionCharts.ready,report.missionCharts.partial,report.missionCharts.series.map(row=>[row.key,row.revision])]);
 const reviewValid=reviewed&&(!includeMissionCharts||reviewedTestRevision===testRevision);
 const resetSelection=()=>{setSelectedPhotos({});setReviewed(false);setMessage('');};
 const refresh=()=>{resetSelection();info.refresh?.();testQuery.retry();};
 const loadMore=()=>{resetSelection();info.loadMore?.();};
 const photoCount=Object.keys(selectedPhotos).length;
 const photoTotal=Object.values(selectedPhotos).reduce((sum,value)=>sum+value.length,0);
 const selectPhoto=(row,value)=>{
  setReviewed(false);setMessage('');
  const next={...selectedPhotos};
  if(!value){delete next[row.ref];setSelectedPhotos(next);return;}
  if(!photoForDossier(value)){setMessage('Esta imagem não está disponível para exportação.');return;}
  next[row.ref]=value;
  if(Object.keys(next).length>DOSSIER_PHOTO_LIMIT||Object.values(next).reduce((sum,photo)=>sum+photo.length,0)>DOSSIER_PHOTO_BUDGET){setMessage('Limite de fotos do arquivo atingido. Remova uma seleção e tente novamente.');return;}
  setSelectedPhotos(next);
 };
 if(!canManage||(user&&user.type!=='admin'))return null;
 const download=()=>{
  if(!reviewValid||info.loading||(!info.loaded&&!info.unavailable?.length))return;
  const html=dossierHtml(report,{selectedPhotos,includeTechnicalDetails,includeMissionCharts:includeMissionCharts&&report.missionCharts.ready});
  downloadBlob(new Blob([html],{type:'text/html;charset=utf-8'}),'newgears-dossie-torneio-'+(report.today||'temporada')+'.html');
  setMessage('Arquivo local solicitado. Abra no navegador para imprimir ou salvar como PDF.');
 };
 return <section className="ng-panel ng-dossier" aria-label="Dossiê do torneio">
  <header className="ng-section-header"><div><p className="ng-eyebrow"><LockKeyhole size={16}/> Técnico · documento interno</p><h3>Dossiê do torneio</h3><p>Reúna em um lugar as provas de evolução, as escolhas da equipe e o que falta preparar. Os registros originais continuam nas áreas de trabalho.</p></div>{info.refresh&&<InterfaceButton disabled={info.loading} onClick={refresh}><RefreshCw size={15}/> Atualizar consulta</InterfaceButton>}</header>
  <div className="ng-dossier-banner"><FileText size={23}/><div><strong>{report.event.name}</strong><p>{report.event.program||'Modalidade a definir'} · {formatDate(report.event.date)} · {report.planVersion?'Plano recebido · revisão '+report.planVersion:'Sem plano confirmado; modelo inicial'}</p>{draftPending&&<p>Há um rascunho local. Salve o plano antes de incluí-lo; esta consulta usa a versão recebida.</p>}</div></div>
  {info.loading&&<p role="status">Consultando os registros privados desta temporada…</p>}
  {report.partial&&<div className="ng-dossier-notice" role="status"><ShieldCheck size={18}/><div><strong>Consulta ainda não completa</strong><p>{report.unavailable.length?'Fontes não confirmadas: '+report.unavailable.map(sourceLabel).join(', ')+'. ':''}{report.truncated.length?'Algumas fontes atingiram o limite de consulta. ':''}{sourceUncertain?'A versão do plano pode não estar atualizada. ':''}A ausência de um registro nesta consulta não prova que ele não exista.</p>{report.truncated.length>0&&info.canLoadMore&&<InterfaceButton onClick={loadMore}>Consultar mais registros</InterfaceButton>}</div></div>}
  <div className="ng-dossier-metrics">
   {[['Registros localizados',info.loaded?report.sources.length:'—'],['Critérios com conclusão e vínculo',report.criteria.length?report.complete+'/'+report.criteria.length:'—'],['Metas documentadas',report.taskState?report.taskState.done+'/'+report.taskState.total:'—'],['Fotos selecionadas',photoCount+'/'+DOSSIER_PHOTO_LIMIT]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}
  </div>
  <section className="ng-dossier-card"><div className="ng-dossier-subhead"><LockKeyhole size={20}/><h4>Configuração oficial de competição</h4></div>{report.officialVersionReady===false?<p>Consulta ainda não confirmada; confira a Oficina quando a conexão voltar.</p>:report.version?<><p><strong>{report.version.action==='freeze'?'Congelada':'Reaberta para revisão'} · Revisão {report.version.revision}</strong>{report.version.pending?' · Evidências pendentes':''}</p><p>Robô: {report.version.robot}</p><p>Garras: {report.version.grippers.join('; ')||'Nenhuma selecionada'}</p></>:<p>Sem configuração oficial definida nesta consulta.</p>}<button type="button" className="ng-text-link" onClick={()=>navigate('engineering')}>Abrir oficina <ArrowRight size={14}/></button></section>
  <DossierMissionCharts charts={report.missionCharts} error={testQuery.snapshot?.error} onRetry={testQuery.retry} onOpen={()=>onSection('mission-tests')}/>
  <section className="ng-dossier-card"><div className="ng-dossier-subhead"><Flag size={20}/><h4>O que falta revisar</h4></div>{report.gaps.length?<ul className="ng-dossier-gaps">{report.gaps.map(text=><li key={text}>{text}</li>)}</ul>:<p>Nenhuma lacuna detectada nos registros consultados. Confira a origem e o regulamento antes de apresentar.</p>}
   <div className="ng-dossier-actions"><InterfaceButton onClick={()=>onSection('criteria')}>Critérios <ArrowRight size={14}/></InterfaceButton><InterfaceButton onClick={()=>onSection('preparation')}>Metas semanais <ArrowRight size={14}/></InterfaceButton><InterfaceButton onClick={()=>onSection('pit')}>Checklist do pit <ArrowRight size={14}/></InterfaceButton></div>
  </section>
  <section className="ng-dossier-card"><div className="ng-dossier-subhead"><ShieldCheck size={20}/><h4>Critérios e evidências localizadas</h4></div><p>O vínculo ajuda a localizar provas reais. Não é nota oficial nem valida automaticamente a qualidade da evidência.</p>
   {report.criteria.length?report.criteria.map(row=><article key={row.id} className="ng-dossier-record"><div className="ng-dossier-record-title"><div><h4>{row.title}</h4><span>{row.completed?'Marcado como concluído':'Ainda não concluído'}</span></div><span className="ng-dossier-pill" data-tone={row.planStatus==='linked'?'ok':'warn'}>{DOSSIER_STATES[row.planStatus]||'Conferir origem'}</span></div>
     {row.refs.length>0&&<ul>{row.refs.map(ref=><li key={ref.ref}>{ref.title} · {ref.found?'localizado':'não confirmado'}</li>)}</ul>}{row.manual&&<p>Descrição ou link manual informado; confira na área original.</p>}</article>):<p>Nenhum critério cadastrado na versão recebida.</p>}
   <button type="button" className="ng-text-link" onClick={()=>onSection('radar')}>Abrir radar para vincular evidências <ArrowRight size={14}/></button>
  </section>
  <section className="ng-dossier-card"><div className="ng-dossier-subhead"><ClipboardList size={20}/><h4>Apresentações e ensaios</h4></div>{report.presentations?<><p>{report.presentations.total} apresentação(ões) diária(s) localizada(s) · {report.presentations.validated} validada(s) · {report.presentations.submitted+report.presentations.presented} aguardando apresentação ou revisão · {report.presentations.retry} para desenvolver novamente.</p>{report.presentations.partial&&<p>Consulta parcial; números podem mudar após atualizar.</p>}</>:<p>Não foi possível confirmar apresentações diárias nesta consulta.</p>}<p>Sem nomes, avaliações individuais ou notas oficiais. Os ensaios do simulador que existem apenas no navegador devem ser conferidos na área original.</p><button type="button" className="ng-text-link" onClick={()=>navigate('training')}>Abrir central de treino <ArrowRight size={14}/></button></section>
  <div className="ng-dossier-controls" role="group" aria-label="Filtrar inventário do dossiê">
   {[['all','Todos os registros'],['gaps','Com lacunas'],['photos','Com foto disponível para consulta']].map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}
  </div>
  <div className="ng-dossier-groups">
   {report.groups.map(group=>{
    const rows=group.rows.filter(row=>filter==='all'||filter==='gaps'&&row.gaps?.length||filter==='photos'&&(row.photo||row.photoPath));
    const visible=showAll[group.id]?rows:rows.slice(0,8);
    return <details key={group.id} open={group.id==='engineering'||group.id==='decisions'?true:undefined} className="ng-dossier-card ng-dossier-group"><summary><span>{group.label}</span><small>{group.count==null?'A consultar':group.count+' localizado(s)'}{group.partial?' · parcial':''}</small></summary>
      {rows.length?<>{visible.map(row=><SourceCard key={row.ref} {...{row,db,user,seasonId,selectedPhotos,onSelect:selectPhoto,onNavigate:navigate}}/>)}{rows.length>8&&<InterfaceButton onClick={()=>setShowAll(value=>({...value,[group.id]:!value[group.id]}))}>{showAll[group.id]?'Mostrar menos':'Mostrar todos ('+rows.length+')'}</InterfaceButton>}</>:<p>Nenhum registro neste filtro.</p>}
    </details>;
   })}
  </div>
  <section className="ng-dossier-card ng-dossier-export" aria-label="Exportar dossiê">
   <div className="ng-dossier-subhead"><Download size={20}/><h4>Montar arquivo para imprimir</h4></div>
   <p>O arquivo HTML abre mesmo sem internet. Nele, use Imprimir / Salvar como PDF. Nada é publicado nem enviado a outras pessoas.</p><p>Por padrão, o arquivo leva o inventário de fontes e as lacunas, sem os textos privados ou fotos. Você pode optar por acrescentar os detalhes técnicos que revisou e selecionar fotos individualmente. Relatórios e diários pessoais permanecem protegidos.</p>
   <label className="ng-dossier-check"><input type="checkbox" checked={includeTechnicalDetails} onChange={event=>{setIncludeTechnicalDetails(event.target.checked);setReviewed(false);}}/> Incluir nomes de soluções, mudanças, resultados e decisões técnicas revisadas.</label>
   <label className="ng-dossier-check"><input type="checkbox" checked={includeMissionCharts&&report.missionCharts.ready} disabled={!report.missionCharts.ready} onChange={event=>{setIncludeMissionCharts(event.target.checked);setReviewed(false);}}/> Incluir gráficos e resultados dos testes consultados (nomes das séries e configurações somente se os detalhes técnicos também estiverem selecionados).</label>
   <p className="ng-dossier-muted">{photoCount} foto(s) selecionada(s) · {(photoTotal/1_000_000).toFixed(2).replace('.',',')} MB de imagens. Limite de {DOSSIER_PHOTO_LIMIT} imagens por arquivo.</p>
   <label className="ng-dossier-check"><input type="checkbox" checked={reviewValid} onChange={event=>{setReviewed(event.target.checked);setReviewedTestRevision(event.target.checked?testRevision:null);}}/> Revisei os títulos, detalhes e fotos selecionados; não há dados pessoais ou rostos no conteúdo que vou exportar.</label>
   {reviewed&&!reviewValid&&<p className="ng-dossier-gap">Os testes foram atualizados. Revise a consulta antes de exportar.</p>}
   {report.partial&&<p className="ng-dossier-gap">Se exportado agora, o arquivo será identificado como consulta parcial.</p>}
   <InterfaceButton variant="primary" onClick={download} disabled={!reviewValid||info.loading||!info.loaded}><Download size={17}/> Baixar dossiê HTML</InterfaceButton>
   {message&&<p role="status">{message}</p>}
  </section>
 </section>;
}
