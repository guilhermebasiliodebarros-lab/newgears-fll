import { useMemo, useState } from 'react';
import { LockKeyhole, UnlockKeyhole, GitBranch, AlertTriangle } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { competitionVersionHistory, versionReference, MAX_OFFICIAL_GRIPPERS, missingOfficialReferences, versionReferenceWarning } from '../utils/competitionVersion';
import { saveOfficialCompetitionVersion } from '../services/competitionVersion';
import './CompetitionVersion.css';

const identify=(ref)=>ref.name+' · '+ref.version;
const formattedTime=at=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(at));
const candidates=(rows,seasonId)=>rows.flatMap(row=>{try{return [versionReference(row,seasonId)];}catch{return [];}});

function Configuration({record}) {
  return <div className="ng-version-config">
    <div><span>Robô selecionado</span><strong>{identify(record.robot)}</strong><small>Registro de {record.robot.date.split('-').reverse().join('/')} · {record.robot.complete?'Evidência completa':'Evidência pendente'}</small></div>
    <div><span>Garras selecionadas</span>{record.grippers.length?<ul>{record.grippers.map(ref=><li key={ref.id}><strong>{identify(ref)}</strong><small>{ref.complete?'Evidência completa':'Evidência pendente'}</small></li>)}</ul>:<strong>Nenhuma garra selecionada</strong>}</div>
  </div>;
}

export default function CompetitionVersionPanel({seasonId,events=[],robots=[],attachments=[],canManage=false,db,user,onSave,preview=false,eventsReady=false,sourcesReady=false}) {
  const versions=useMemo(()=>competitionVersionHistory(events,seasonId),[events,seasonId]);
  const [confirmedRecord,setConfirmedRecord]=useState(null);
  const history=confirmedRecord&&!versions.some(row=>row.revision===confirmedRecord.revision)?[confirmedRecord,...versions].sort((a,b)=>b.revision-a.revision):versions;
  const current=history[0]||null;
  const frozen=current?.action==='freeze';
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const robotOptions=useMemo(()=>candidates(robots,seasonId),[robots,seasonId]);
  const gripperOptions=useMemo(()=>candidates(attachments,seasonId),[attachments,seasonId]);
  const activeRobot=robotOptions.find(row=>row.id===draft?.robotId);
  const activeGrippers=(draft?.gripperIds||[]).map(id=>gripperOptions.find(row=>row.id===id)).filter(Boolean);
  const pending=Boolean(activeRobot&&!activeRobot.complete||activeGrippers.some(ref=>!ref.complete));
  const manage=canManage&&Boolean(onSave||db&&user?.type==='admin');
  const ready=preview||eventsReady&&sourcesReady;
  const missing=canManage&&ready?missingOfficialReferences(current,robots,attachments):[];
  const changed=canManage&&ready&&frozen?[robots.find(row=>row.id===current.robot.id),...current.grippers.map(ref=>attachments.find(row=>row.id===ref.id))].filter(Boolean).filter(row=>versionReferenceWarning(row,current,row.id===current.robot.id?'robot':'attachment')!=='Versão oficial'):[];
  const update=(key,value)=>setDraft(prev=>({...prev,[key]:value,confirmed:false,mutationId:crypto.randomUUID()}));
  const startAction=(action)=>{
    setError('');setNotice('');
    setDraft({action,expectedRevision:current?.revision||0,robotId:'',gripperIds:[],reason:'',confirmed:false,allowPending:false,mutationId:crypto.randomUUID()});
  };
  async function submit(event){
    event.preventDefault();
    if(!manage||!ready||busy||!draft)return;
    if((current?.revision||0)!==draft.expectedRevision){setError('A configuração mudou. Cancele e reabra a ação.');return;}
    setBusy(true);setError('');setNotice('');
    try{
      const input={...draft,seasonId,selectedRobot:activeRobot,selectedGrippers:activeGrippers};
      if(draft.action==='freeze'&&activeGrippers.length!==draft.gripperIds.length)throw Error('Uma garra selecionada não está mais disponível.');
      const saved=onSave?await onSave(input):await saveOfficialCompetitionVersion({...input,db,user});
      setConfirmedRecord(saved);setDraft(null);setNotice(preview?'Alteração fictícia registrada.':'Alteração confirmada e compartilhada com a equipe.');
    }catch(issue){setError(issue?.message||'Não foi possível confirmar.');}
    finally{setBusy(false);}
  }
  return <section className="ng-panel ng-version-panel" aria-label="Versão oficial de competição">
    <header className="ng-section-header"><div><p className="ng-eyebrow"><LockKeyhole size={16}/> Engenharia · configuração de torneio</p><h2>Versão oficial de competição</h2><p>Congelar é confirmar o robô e as garras escolhidos para competir. A equipe continua livre para testar outras versões e fazer correções necessárias de segurança; a escolha oficial só muda após uma revisão explícita do técnico.</p></div></header>
    <div className="ng-version-status"><span className={'ng-badge'+(!frozen?' ng-badge--warning':'')}><strong>{!eventsReady&&!preview?(current?'Último registro conhecido · confirmação pendente':'Versão oficial ainda não confirmada'):frozen?'Configuração congelada':current?'Reaberta para revisão':'Sem versão oficial definida'}</strong></span>{current&&<small>Revisão {current.revision} · {formattedTime(current.at)}</small>}</div>
    {current&&<><Configuration record={current}/>{current.reason&&<p className="ng-status-note">{current.action==='reopen'?'Motivo da reabertura: ':'Observação: '}{current.reason}</p>}{!frozen&&<p className="ng-status-note">Acima está a última configuração registrada. Nenhuma versão está congelada enquanto a revisão estiver aberta.</p>}</>}
    {!current&&(eventsReady||preview)&&<p className="ng-status-note">Antes do torneio, confirme as versões reais já cadastradas na Oficina. Nenhuma versão será escolhida automaticamente.</p>}
    {frozen&&<p className="ng-status-note">Se precisar testar uma versão diferente da oficial, registre a nova versão e avise o técnico antes da competição. Uma mudança de segurança não deve esperar a autorização do sistema.</p>}
    {frozen&&(missing.length>0||changed.length>0)&&<div className="ng-version-warning" role="status"><AlertTriangle size={20}/><div><strong>As referências precisam ser conferidas</strong>{missing.map(ref=><p key={'missing-'+ref.id}>{identify(ref)}: registro original não encontrado na oficina.</p>)}{changed.map(row=><p key={'changed-'+row.id}>{row.name} · {row.version}: o registro associado foi alterado após o congelamento.</p>)}<p>A configuração registrada permanece no histórico. Faça uma nova revisão se a versão real mudou.</p></div></div>}
    {(!eventsReady&&!preview||manage&&!ready)&&<p className="ng-status-note" role="status">Aguardando a confirmação dos registros pelo servidor. Não é possível concluir se a configuração existe ou alterar a seleção enquanto faltam dados atualizados.</p>}
    {manage&&ready&&!draft&&<div className="ng-version-actions">{frozen?<InterfaceButton onClick={()=>startAction('reopen')}><UnlockKeyhole size={17}/> Reabrir configuração</InterfaceButton>:<InterfaceButton variant="primary" onClick={()=>startAction('freeze')} disabled={!robotOptions.length}><LockKeyhole size={17}/> Congelar versão oficial</InterfaceButton>}{!frozen&&!robotOptions.length&&<p>Cadastre um robô com nome, versão e data na Oficina antes de continuar.</p>}</div>}
    {draft&&manage&&<form className="ng-version-form" onSubmit={submit} aria-label={draft.action==='freeze'?'Confirmar configuração oficial':'Reabrir configuração oficial'}>
      <h3>{draft.action==='freeze'?'Escolher a configuração que vai competir':'Reabrir para uma nova revisão'}</h3>
      {draft.action==='freeze'?<>
        <label>Versão do robô<select value={draft.robotId} required disabled={busy} onChange={e=>update('robotId',e.target.value)}><option value="">Selecione uma versão salva</option>{robotOptions.map(ref=><option key={ref.id} value={ref.id}>{identify(ref)} · {ref.date}{!ref.complete?' · evidência pendente':''}</option>)}</select></label>
        <fieldset className="ng-version-picker" disabled={busy}><legend>Versões das garras (opcional, até {MAX_OFFICIAL_GRIPPERS})</legend>
          {gripperOptions.length?gripperOptions.map(ref=><label key={ref.id} className="ng-version-check"><input type="checkbox" checked={draft.gripperIds.includes(ref.id)} disabled={!draft.gripperIds.includes(ref.id)&&draft.gripperIds.length>=MAX_OFFICIAL_GRIPPERS} onChange={e=>update('gripperIds',e.target.checked?[...draft.gripperIds,ref.id]:draft.gripperIds.filter(id=>id!==ref.id))}/><span>{identify(ref)}<small>{ref.date}{!ref.complete?' · evidência pendente':''}</small></span></label>):<p>Nenhuma garra identificada disponível.</p>}
        </fieldset>
        {pending&&<label className="ng-version-check ng-version-warning"><input type="checkbox" checked={draft.allowPending} onChange={e=>update('allowPending',e.target.checked)} required/><span>Há registros sem foto ou resultado completo. Confirmo que a pendência será mantida explícita e revisada antes do torneio.</span></label>}
      </>:<p>A escolha anterior será preservada. Depois de revisar o equipamento ou teste, confirme uma nova configuração. Não é necessário apagar nenhum registro.</p>}
      <label>{draft.action==='reopen'?'Motivo da reabertura':'Observação técnica (opcional)'}<input disabled={busy} value={draft.reason} onChange={e=>update('reason',e.target.value)} required={draft.action==='reopen'} minLength={draft.action==='reopen'?5:0} maxLength={240} placeholder="Ex.: ajuste na base após teste de estabilidade" /></label>
      <label className="ng-version-check"><input type="checkbox" checked={draft.confirmed} onChange={e=>setDraft(prev=>({...prev,confirmed:e.target.checked}))} required disabled={busy}/><span>{draft.action==='freeze'?'Conferi a seleção e autorizo compartilhar estas referências técnicas com a equipe.':'Confirmo que a versão deixa de estar congelada, mantendo o histórico anterior.'}</span></label>
      <div className="ng-version-actions"><InterfaceButton disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancelar</InterfaceButton><InterfaceButton variant="primary" type="submit" disabled={busy||!ready||!draft.confirmed||Boolean(pending&&!draft.allowPending)}>{busy?'Confirmando…':draft.action==='freeze'?'Confirmar congelamento':'Confirmar reabertura'}</InterfaceButton></div>
    </form>}
    {error&&<p className="ng-error" role="alert">{error}</p>}{notice&&<p className="ng-status-note" role="status">{notice}</p>}
    {history.length>0&&<details className="ng-version-history"><summary>Histórico da configuração do torneio ({history.length})</summary>
      {history.map(row=><article key={row.revision}><h3>Revisão {row.revision} · {row.action==='freeze'?'Congelamento confirmado':'Reabertura'}</h3><p>{formattedTime(row.at)}{row.reason?' · '+row.reason:''}</p><Configuration record={row}/></article>)}
    </details>}
  </section>;
}
