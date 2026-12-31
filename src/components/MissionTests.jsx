import { useEffect, useState } from 'react';
import { Activity, AlertCircle, CheckCircle2, Clock3, Edit3, Flag, Plus, Target } from 'lucide-react';
import { DialogSurface, InterfaceButton } from './InterfacePrimitives';
import { missionTestStore } from '../services/missionTests';
import { MAX_MISSION_ATTEMPTS, MAX_MISSION_TRACKS, MAX_ATTEMPT_CORRECTIONS, TEST_FAILURE_CAUSES, missionTestMetrics } from '../utils/missionTests';
import { showDay, teamDay } from '../utils/seasonManagement';
import './MissionTests.css';

const emptyGoal={code:'',name:'',configuration:'',criterion:'',targetSeconds:null};
const outcomes={success:'Acerto',failure:'Falha',void:'Anulada'};
const stages={insufficient:'Histórico insuficiente',consistent:'Consistente para revisão',review:'Precisa de novos ajustes'};
const fmt=value=>value===null?'—':Number(value).toLocaleString('pt-BR',{maximumFractionDigits:1});
const formatTime=value=>value===null?'—':fmt(value)+' s';

function GoalForm({dialog,onSave,onClose,busy,officialVersion,officialVersionReady}){
 const [goal,setGoal]=useState(dialog.track?dialog.track.goal:emptyGoal);
 const modify=(key,value)=>setGoal(current=>({...current,[key]:value}));
 return <form className="ng-mission-form" onSubmit={event=>{event.preventDefault();onSave({action:dialog.track?'edit-goal':'create',goal});}}>
  <p>Uma série representa a mesma missão, configuração e condição de sucesso. Ao mudar o robô, a garra ou o critério depois de testar, abra outra série para não misturar resultados.</p>
  <label>Código da missão (opcional)<input value={goal.code} onChange={e=>modify('code',e.target.value)} maxLength={36} placeholder="Ex.: M04"/></label>
  <label>Nome da missão / objetivo<input value={goal.name} onChange={e=>modify('name',e.target.value)} minLength={3} maxLength={100} required placeholder="Ex.: Levar a peça até a zona de entrega"/></label>
  <label>Configuração testada (robô, garra, código, versão)<input value={goal.configuration} onChange={e=>modify('configuration',e.target.value)} minLength={2} maxLength={140} required placeholder="Ex.: Robô Atlas V2 · Garra A · Código V3"/></label>
  {officialVersionReady&&officialVersion?.action==='freeze'&&<InterfaceButton disabled={busy} onClick={()=>modify('configuration',`Oficial rev. ${officialVersion.revision} · ${officialVersion.robot.name} ${officialVersion.robot.version} · ${officialVersion.grippers.map(row=>row.name+' '+row.version).join(', ')}`.slice(0,140))}>Usar configuração oficial confirmada</InterfaceButton>}
  <label>Como saber se a missão teve sucesso?<textarea value={goal.criterion} onChange={e=>modify('criterion',e.target.value)} minLength={5} maxLength={300} required rows={3} placeholder="Ex.: Peça inteira dentro da área marcada, sem tocar no campo manualmente."/></label>
  <label>Meta interna de tempo (segundos, opcional)<input type="number" step=".1" min=".1" max="3600" value={goal.targetSeconds??''} onChange={e=>modify('targetSeconds',e.target.value===''?null:Number(e.target.value))} placeholder="Sem meta definida"/></label>
  <div className="ng-mission-actions"><InterfaceButton disabled={busy} onClick={onClose}>Cancelar</InterfaceButton><InterfaceButton type="submit" variant="primary" disabled={busy}>{busy?'Confirmando…':dialog.track?'Salvar objetivo':'Criar série'}</InterfaceButton></div>
 </form>;
}
function AttemptForm({dialog,today,onSave,onClose,busy}){
 const old=dialog.attempt;
 const [data,setData]=useState(old?old.data:{date:today,outcome:'',seconds:'',cause:'',details:''});
 const [reason,setReason]=useState('');
 const modify=(key,value)=>setData(current=>({...current,[key]:value}));
 const failed=data.outcome==='failure';
 return <form className="ng-mission-form" onSubmit={event=>{event.preventDefault();onSave({action:old?'correct':'append',attemptId:old?.id||dialog.attemptId,data:{...data,seconds:Number(data.seconds)},...(old?{reason}:{})});}}>
  <p><strong>{dialog.track.goal.name}</strong> · {dialog.track.goal.configuration}</p><p>Acerto significa: {dialog.track.goal.criterion}. Registre o tempo realmente medido, inclusive nas falhas. {old?'A correção preserva os valores anteriores e sua justificativa.':''}</p>
  <label>Data do teste<input type="date" required max={today} value={data.date} onChange={e=>modify('date',e.target.value)}/></label>
  <label>Resultado observado<select required value={data.outcome} onChange={e=>modify('outcome',e.target.value)}><option value="">Selecione o resultado</option><option value="success">Acerto</option><option value="failure">Falha</option>{old&&<option value="void">Anular tentativa registrada incorretamente</option>}</select></label>
  <label>Tempo medido (segundos)<input type="number" required min=".1" max="3600" step=".1" value={data.seconds} onChange={e=>modify('seconds',e.target.value)} /></label>
  {failed&&<label>Causa provável da falha<select required value={data.cause} onChange={e=>modify('cause',e.target.value)}><option value="">Selecione</option>{Object.entries(TEST_FAILURE_CAUSES).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label>}
  <label>{failed?'O que realmente aconteceu?':'Observação técnica (opcional)'}<textarea value={data.details} onChange={e=>modify('details',e.target.value)} required={failed} minLength={failed?5:0} maxLength={200} rows={3} placeholder="Sem nomes de alunos ou dados pessoais."/></label>
  {old&&<label>Motivo da correção / anulação<textarea required minLength={5} maxLength={180} rows={2} value={reason} onChange={e=>setReason(e.target.value)} /></label>}
  <div className="ng-mission-actions"><InterfaceButton disabled={busy} onClick={onClose}>Cancelar</InterfaceButton><InterfaceButton type="submit" variant="primary" disabled={busy}>{busy?'Confirmando…':old?'Salvar correção':'Registrar tentativa'}</InterfaceButton></div>
 </form>;
}
function AttemptRow({row,onCorrect,disabled,target}){
 const a=row.data;
 const prev=(row.corrections||[]);
 return <article className="ng-mission-attempt"><div><span className="ng-mission-state" data-state={a.outcome}>{outcomes[a.outcome]}</span><strong>{showDay(a.date)} · {formatTime(a.seconds)}</strong>{a.outcome==='success'&&target!==null&&<small>{a.seconds<=target?'Dentro da meta de tempo':'Acima da meta de tempo'}</small>}{a.cause&&<p><b>{TEST_FAILURE_CAUSES[a.cause]}:</b> {a.details}</p>}{!a.cause&&a.details&&<p>{a.details}</p>}
  {prev.length>0&&<details><summary>{prev.length} correção(ões) preservada(s)</summary>{prev.map((correction,index)=><div key={index} className="ng-mission-correction"><small>{showDay(correction.at.slice(0,10))} · {correction.reason}</small><p>Antes: {showDay(correction.previous.date)} · {outcomes[correction.previous.outcome]} · {formatTime(correction.previous.seconds)}{correction.previous.cause?' · '+TEST_FAILURE_CAUSES[correction.previous.cause]:''}{correction.previous.details?' · '+correction.previous.details:''}</p></div>)}</details>}
 </div><InterfaceButton disabled={disabled||prev.length>=MAX_ATTEMPT_CORRECTIONS} onClick={onCorrect}><Edit3 size={14}/> Corrigir</InterfaceButton></article>;
}
function MissionCard({track,onOpen,editable}){
 const metrics=missionTestMetrics(track);
 return <article className="ng-mission-card"><header><div><p className="ng-eyebrow"><Target size={15}/>{track.goal.code||'Missão / objetivo de teste'}</p><h4>{track.goal.name}</h4><p>{track.goal.configuration}</p></div><span className="ng-mission-state" data-state={metrics.readiness}>{stages[metrics.readiness]}</span></header>
 <p><strong>Critério de acerto:</strong> {track.goal.criterion}</p>
 <p><strong>Meta interna de tempo:</strong> {track.goal.targetSeconds===null?'A definir':formatTime(track.goal.targetSeconds)}</p>
 <div className="ng-mission-metrics"><div><span>Tentativas válidas</span><strong>{metrics.count}</strong><small>{metrics.voided?metrics.voided+' anulada(s), fora da conta':'Sem anulações'}</small></div><div><span>Taxa de acerto</span><strong>{metrics.rate===null?'—':metrics.rate+'%'}</strong><small>{metrics.successes}/{metrics.count} válidas · {metrics.failures} falhas</small></div><div><span>Tempo médio medido</span><strong>{formatTime(metrics.averageTime)}</strong><small>Inclui acertos e falhas válidas</small></div><div><span>Tempo médio / melhor acerto</span><strong>{formatTime(metrics.averageSuccessTime)}</strong><small>Melhor: {formatTime(metrics.bestSuccessTime)}</small></div></div>
 <p className="ng-mission-readiness"><Flag size={16}/>{metrics.count?metrics.recentWithin+'/'+metrics.recent.length+' tentativas mais recentes cumpriram o critério'+(track.goal.targetSeconds!==null?' e a meta de tempo.':'.'):'Nenhuma tentativa registrada nesta configuração.'} {metrics.count<5?'Registre pelo menos cinco para observar consistência.':metrics.readiness==='consistent'?'Indício favorável para o técnico decidir o próximo passo.':'Revise o padrão de falhas antes de decidir.'}</p>
 {metrics.causes.length>0&&<div className="ng-mission-causes"><strong>Causas prováveis registradas</strong>{metrics.causes.map(row=><div key={row.id}><span>{row.label}</span><b>{row.count}</b></div>)}</div>}
 <div className="ng-mission-actions"><InterfaceButton disabled={!editable||track.attempts.length>=MAX_MISSION_ATTEMPTS} variant="primary" onClick={()=>onOpen({mode:'attempt',track,attemptId:crypto.randomUUID()})}><Plus size={16}/> Registrar tentativa</InterfaceButton>{!track.attempts.length&&<InterfaceButton disabled={!editable} onClick={()=>onOpen({mode:'goal',track,trackId:track.id})}><Edit3 size={14}/> Editar objetivo</InterfaceButton>}</div>
 {track.attempts.length>=MAX_MISSION_ATTEMPTS&&<p>Limite desta série atingido; abra outra série para continuar e preserve este histórico.</p>}
 {track.attempts.length>0&&<details className="ng-mission-history"><summary>Histórico ({track.attempts.length} tentativa(s))</summary>{[...track.attempts].reverse().map(row=><AttemptRow key={row.id} {...{row,target:track.goal.targetSeconds}} disabled={!editable} onCorrect={()=>onOpen({mode:'attempt',track,attempt:row})}/>)}</details>}
 </article>;
}

export default function MissionTests({db,user,seasonId,today=teamDay(),officialVersion,officialVersionReady,store=missionTestStore,preview=false}){
 const [snapshot,setSnapshot]=useState(null),[fetchError,setFetchError]=useState(''),[message,setMessage]=useState(''),[saveError,setSaveError]=useState(''),[dialog,setDialog]=useState(null),[busy,setBusy]=useState(false),[attempt,setAttempt]=useState(0),[search,setSearch]=useState('');
 const scope=JSON.stringify([user?.uid,user?.type,seasonId,attempt]);
 const active=user?.type==='admin'&&Boolean(seasonId)&&(db||preview);
 useEffect(()=>{
  if(!active)return;
  let live=true;
  const stop=store.subscribe({db,user,seasonId,onData:data=>{if(live){setSnapshot({scope,...data});setFetchError('');}},onError:error=>{if(live){setSnapshot({scope,ready:false,tracks:[]});setFetchError(error.message||'Não foi possível consultar os testes.');}}});
  return ()=>{live=false;stop();};
 },[db,scope,active,store,seasonId]); // scope includes user identity and role
 const ready=snapshot?.scope===scope&&snapshot.ready===true;
 const tracks=ready?snapshot.tracks:[];
 const editable=ready&&!busy;
 const open=next=>{setSaveError('');setMessage('');setDialog({...next,scope});};
 const save=async input=>{
  if(!dialog||dialog.scope!==scope||!editable)return;
  setBusy(true);setSaveError('');
  try{
   await store.save({db,user,seasonId,trackId:dialog.track?.id||dialog.trackId,expectedRevision:dialog.track?.revision||0,input});
   setDialog(null);setMessage(preview?'Registro fictício salvo.':'Registro confirmado no servidor.');
  }catch(error){setSaveError(error.message||'Não foi possível confirmar. Revise a conexão e tente novamente.');}
  finally{setBusy(false);}
 };
 if(user?.type!=='admin')return null;
 const shown=tracks.filter(track=>[track.goal.name,track.goal.code,track.goal.configuration].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
 const summaries=tracks.map(missionTestMetrics);
 const consistent=summaries.filter(item=>item.readiness==='consistent').length;
 return <section className="ng-panel ng-mission-tests" aria-label="Central de testes do robô">
  <header className="ng-section-header"><div><p className="ng-eyebrow"><Activity size={16}/> Engenharia · tentativas reais</p><h3>Central de testes do robô</h3><p>Registre acertos, falhas e tempo por missão e configuração. Decida com base em testes observados, não somente na pontuação de um round.</p></div><InterfaceButton disabled={!editable||snapshot?.partial||tracks.length>=MAX_MISSION_TRACKS} variant="primary" onClick={()=>open({mode:'goal',trackId:crypto.randomUUID()})}><Plus size={16}/> Nova missão de teste</InterfaceButton></header>
  <p className="ng-mission-notice"><AlertCircle size={17}/> Registro privado do técnico. Não altera a pontuação de round, XP, notas ou qualquer decisão automática. Não presume a modalidade ou o regulamento de 2027.</p>
  {!ready&&<p role="status">Aguardando confirmação dos testes da temporada. Nenhum resultado desatualizado será usado para calcular a consistência.</p>}
  {fetchError&&<p role="alert" className="ng-error">{fetchError} <InterfaceButton onClick={()=>setAttempt(value=>value+1)}>Tentar novamente</InterfaceButton></p>}
  {ready&&snapshot.partial&&<p role="status" className="ng-mission-notice">A consulta atingiu o limite. As métricas abaixo se aplicam somente às séries localizadas; não indicam a situação da equipe inteira.</p>}
  {ready&&<><div className="ng-mission-overview">{[['Séries localizadas',tracks.length],['Tentativas válidas',summaries.reduce((sum,row)=>sum+row.count,0)],['Séries consistentes para revisão',consistent]].map(([title,count])=><article key={title}><span>{title}</span><strong>{count}</strong></article>)}</div>
    <p className="ng-mission-muted"><CheckCircle2 size={16}/> Indicador interno: com pelo menos cinco testes válidos, quatro dos cinco mais recentes cumprem o critério (e a meta de tempo, se definida) e o último também cumpre. Cada configuração é avaliada separadamente; não é certificação de prontidão.</p>
    {tracks.length===0?<div className="ng-mission-empty"><Clock3 size={25}/><strong>Nenhum teste registrado nesta temporada.</strong><p>Crie uma missão com um objetivo observável, identifique a configuração real e registre uma tentativa de cada vez.</p></div>:<><label className="ng-mission-search">Buscar missão ou configuração<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Ex.: M04, Robô V2…"/></label>{shown.length===0&&<p>Nenhuma série encontrada.</p>}<div className="ng-mission-cards">{shown.map(track=><MissionCard key={track.id} track={track} onOpen={open} editable={editable}/>)}</div></>}
  </>}
  {message&&<p role="status">{message}</p>}
  {dialog&&dialog.scope===scope&&<DialogSurface closeButton label={dialog.mode==='goal'?'Configurar missão de teste':'Registrar resultado'} onClose={()=>{if(!busy)setDialog(null);}} className="ng-mission-dialog">
   <h2>{dialog.mode==='goal'?dialog.track?'Editar missão de teste':'Nova missão de teste':dialog.attempt?'Corrigir tentativa':'Registrar tentativa'}</h2>
   {!editable&&!busy&&<p role="status">Aguarde confirmação dos registros antes de salvar.</p>}
   {saveError&&<p className="ng-error" role="alert">{saveError}</p>}
   {dialog.mode==='goal'?<GoalForm {...{dialog,busy:busy||!editable,officialVersion,officialVersionReady}} onSave={save} onClose={()=>setDialog(null)}/>:<AttemptForm {...{dialog,today,busy:busy||!editable}} onSave={save} onClose={()=>setDialog(null)}/>}
  </DialogSurface>}
 </section>;
}
