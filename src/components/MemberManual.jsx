import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, ClipboardCheck, Pencil, Users } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { defaultManualSections, manualSectionTitles, memberManualHistory } from '../utils/memberManual';
import { publishMemberManual, readManualAcknowledgements, acknowledgeMemberManual } from '../services/memberManual';
import { isActiveStudent } from '../utils/teamProcesses';
import './MemberManual.css';

const when=at=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(at));
const messageError=error=>error?.code==='permission-denied'||String(error?.message||'').includes('permission')?'As confirmações de leitura ainda não estão liberadas neste servidor. O manual permanece disponível; não foi possível consultar ou registrar as leituras nesta sessão.':error?.message||'Não foi possível verificar as confirmações. Tente novamente.';

function ManualSections({sections}){
 return <div className="ng-member-sections">{Object.entries(manualSectionTitles).map(([id,title],i)=><article key={id}><span className="ng-member-section-number">{String(i+1).padStart(2,'0')}</span><div><h3>{title}</h3><p>{sections[id]}</p></div></article>)}</div>;
}

export default function MemberManual({seasonId,events=[],eventsReady=false,technical=false,students=[],user,db,preview=false,onPublish,onRead,onAcknowledge}){
 const history=useMemo(()=>memberManualHistory(events,seasonId),[events,seasonId]);
 const [saved,setSaved]=useState(null),[draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selectedReading,setSelectedReading]=useState('');
 const [checked,setChecked]=useState(false),[ackState,setAckState]=useState(null),[reload,setReload]=useState(0),[ackBusy,setAckBusy]=useState(false);
 const latest=history[0]||null,current=saved&&(!latest||saved.revision>latest.revision)?saved:latest;
 const reading=technical&&selectedReading?history.find(row=>row.id===selectedReading)||current:current;
 const version=reading?.id||'',roleKey=technical?'coach':user?.studentId||'';
 const confirmed=preview||eventsReady;
 const currentAck=ackState?.version===version&&ackState?.roleKey===roleKey?ackState:null;
 const activeStudents=students.filter(isActiveStudent);
 const callbacks=useRef({onRead,db,user}); callbacks.current={onRead,db,user};
 useEffect(()=>{
   if(!confirmed||!version||!roleKey)return undefined;
   let alive=true;
   setAckState({version,roleKey,loading:true,records:[],error:''});
   const context=callbacks.current;
   Promise.resolve().then(()=>context.onRead?context.onRead({seasonId,eventId:version}):readManualAcknowledgements({db:context.db,user:context.user,seasonId,eventId:version})).then(
    records=>{if(alive)setAckState({version,roleKey,loading:false,records,error:''});},
    issue=>{if(alive)setAckState({version,roleKey,loading:false,records:[],error:messageError(issue)});}
   );
   return ()=>{alive=false;};
 },[confirmed,version,roleKey,reload,seasonId]);
 useEffect(()=>{setChecked(false);setNotice('');},[version,roleKey]);
 const beginEdit=()=>{
  setError('');setNotice('');
  setDraft({sections:{...(current?.sections||defaultManualSections())},expectedRevision:current?.revision||0,mutationId:crypto.randomUUID(),confirmed:false});
 };
 async function publish(submitEvent){
  submitEvent.preventDefault();
  if(!technical||!confirmed||busy||!draft?.confirmed)return;
  if((current?.revision||0)!==draft.expectedRevision){setError('A edição foi atualizada. Cancele e reabra o manual.');return;}
  setBusy(true);setError('');setNotice('');
  try{
   const props={...draft,seasonId};
   const record=onPublish?await onPublish(props):await publishMemberManual({...props,db,user});
   setSaved(record);setSelectedReading('');setDraft(null);setNotice(preview?'Edição fictícia publicada.':'Nova versão do manual confirmada. As leituras de versões anteriores não confirmam esta edição.');
  }catch(issue){setError(issue?.message||'Não foi possível publicar.');}finally{setBusy(false);}
 }
 async function acknowledge(){
  if(technical||!confirmed||!checked||ackBusy||!version||!currentAck||currentAck.error||currentAck.loading)return;
  setAckBusy(true);setError('');setNotice('');
  try{
   const args={seasonId,eventId:version,confirmed:true};
   const receipt=onAcknowledge?await onAcknowledge(args):await acknowledgeMemberManual({...args,db,user});
   setAckState({version,roleKey,loading:false,records:[receipt],error:''});setChecked(false);
   setNotice(preview?'Leitura fictícia confirmada.':'Sua leitura foi registrada e confirmada.');
  }catch(issue){setError(messageError(issue));setReload(n=>n+1);}finally{setAckBusy(false);}
 }
 const records=currentAck?.records||[];
 const acknowledged=records.some(row=>row.studentId===roleKey);
 const canPublish=technical&&(Boolean(onPublish)||db&&user?.type==='admin');
 return <section className="ng-panel ng-member-manual" aria-label="Manual do integrante">
   <header className="ng-section-header"><div><p className="ng-eyebrow"><BookOpen size={17}/> Orientações da equipe</p><h2>Manual do integrante</h2><p>Combinados para aprender, colaborar e organizar o trabalho com evidências reais, sem transformar os treinos em uma cobrança automática.</p></div></header>
   {preview&&<p className="ng-status-note">Simulação com dados fictícios. Nenhuma edição ou confirmação é enviada ao servidor.</p>}
   <div className="ng-member-status"><span className={'ng-badge'+(!current||!confirmed?' ng-badge--warning':'')}>{!confirmed?'Confirmação do servidor pendente':current?'Edição '+current.revision+' publicada':'Modelo inicial · aguardando publicação'}</span>{current&&<small>{when(current.at)}</small>}</div>
   {!confirmed&&<p role="status" className="ng-status-note">Aguardando o servidor. O último conteúdo conhecido não deve ser tratado como edição vigente até a confirmação.</p>}
   {!current&&confirmed&&<p className="ng-status-note">{technical?'Este modelo é um ponto de partida. Revise e publique quando os combinados estiverem definidos.':'As orientações abaixo são um modelo inicial. O técnico precisa publicar a primeira edição para que você confirme a leitura.'}</p>}
   {canPublish&&confirmed&&!draft&&<div className="ng-member-actions"><InterfaceButton variant="primary" onClick={beginEdit}><Pencil size={16}/> {current?'Preparar nova edição':'Revisar e publicar primeira edição'}</InterfaceButton></div>}
   {canPublish&&draft&&<form className="ng-member-editor" onSubmit={publish} aria-label="Editar combinados do manual">
    <h3>Edição {(draft.expectedRevision||0)+1} · rascunho</h3><p>Não inclua nomes, avaliações pessoais ou situações particulares. A publicação será visível para os integrantes ativos, e cada edição tem sua própria confirmação.</p>
    {Object.entries(manualSectionTitles).map(([id,title])=><label key={id}>{title}<textarea required minLength={20} maxLength={480} rows={3} disabled={busy} value={draft.sections[id]} onChange={e=>setDraft(prev=>({...prev,confirmed:false,mutationId:crypto.randomUUID(),sections:{...prev.sections,[id]:e.target.value}}))}/></label>)}
    <label className="ng-member-check"><input required type="checkbox" checked={draft.confirmed} onChange={e=>setDraft(prev=>({...prev,confirmed:e.target.checked}))} disabled={busy}/><span>Revisei os combinados e confirmo que são orientações coletivas, claras e adequadas para a equipe.</span></label>
    <div className="ng-member-actions"><InterfaceButton disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancelar</InterfaceButton><InterfaceButton variant="primary" type="submit" disabled={busy||!draft.confirmed||!confirmed}>{busy?'Publicando…':'Publicar edição'}</InterfaceButton></div>
   </form>}
   {!draft&&<ManualSections sections={current?.sections||defaultManualSections()}/>}
   {current&&confirmed&&<section className="ng-member-readings" aria-label={technical?'Acompanhamento privado das leituras':'Minha confirmação de leitura'}>
    <h3>{technical?<><Users size={18}/> Acompanhamento privado das leituras</>:<><ClipboardCheck size={18}/> Minha confirmação de leitura</>}</h3>
    {technical&&history.length>1&&<label className="ng-member-reading-select">Consultar edição<select value={selectedReading} onChange={e=>setSelectedReading(e.target.value)}><option value="">Edição vigente</option>{history.filter(item=>item.id!==current.id).map(item=><option key={item.id} value={item.id}>Edição {item.revision} (anterior)</option>)}</select></label>}
    <p>Confirmar a leitura indica que você leu esta edição. Não é tarefa pontuada, concordância jurídica ou punição; dúvidas devem ser discutidas com o técnico.</p>
    {(!currentAck||currentAck.loading)&&<p role="status">Consultando confirmações no servidor…</p>}
    {currentAck?.error&&<><p role="alert" className="ng-status-note">{currentAck.error}</p><InterfaceButton onClick={()=>setReload(n=>n+1)}>Tentar novamente</InterfaceButton></>}
    {currentAck&&!currentAck.loading&&!currentAck.error&&(
     technical?<><p><strong>{activeStudents.filter(person=>records.some(row=>row.studentId===person.id)).length} de {activeStudents.length}</strong> integrantes ativos confirmaram a edição {reading.revision}.</p>
       {activeStudents.length===0?<p>Nenhum integrante ativo cadastrado.</p>:<ul className="ng-member-roster">{activeStudents.map(person=>{const receipt=records.find(row=>row.studentId===person.id);return <li key={person.id}><strong>{person.name}</strong><span className={receipt?'':'ng-badge ng-badge--warning'}>{receipt?'Confirmou · '+when(receipt.at):'Aguardando leitura'}</span></li>;})}</ul>}
       <InterfaceButton onClick={()=>setReload(n=>n+1)}>Atualizar confirmações</InterfaceButton></>
     :acknowledged?<p className="ng-member-confirmed" role="status"><CheckCircle2 size={19}/> Leitura da edição {current.revision} registrada em {when(records.find(row=>row.studentId===roleKey).at)}.</p>
     :<><label className="ng-member-check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)} disabled={ackBusy}/><span>Li esta edição. Sei como registrar minhas atividades e posso pedir ajuda ao técnico se tiver dúvidas.</span></label><InterfaceButton variant="primary" disabled={!checked||ackBusy} onClick={acknowledge}>{ackBusy?'Confirmando…':'Confirmar leitura da edição '+current.revision}</InterfaceButton></>
    )}
   </section>}
   {error&&<p role="alert" className="ng-error">{error}</p>}{notice&&<p role="status" className="ng-status-note">{notice}</p>}
   {technical&&history.length>1&&<details className="ng-member-history"><summary>Histórico publicado ({history.length} edições)</summary>{history.map(record=><details key={record.id}><summary>Edição {record.revision} · {when(record.at)}</summary><ManualSections sections={record.sections}/></details>)}</details>}
 </section>;
}
