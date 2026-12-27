import { useEffect, useState } from 'react';
import { BookOpen, ClipboardList, Download, Plus } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { decisionPending, decisionsReport, emptyDecision, sortDecisions, validateDecision } from '../utils/engineeringDecisions';
import { engineeringRecords } from '../utils/engineeringEvidence';
import { engineeringDecisionStore } from '../services/engineeringDecisions';
import { downloadBlob } from '../utils/download';
import './EngineeringDecisions.css';

const fields=[['date','Data da decisão',10],['decision','Decisão tomada',180],['reason','Por que escolhemos isso?',500],['hypothesis','Qual hipótese queremos verificar?',400],['alternative','Qual alternativa consideramos?',400],['version','Nome e versão do robô / garra',140],['result','Resultado observado',500],['evidence','Referência da evidência real',300],['nextStep','Próximo passo',300]];
const localDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
export default function EngineeringDecisions({db,user,seasonId,robotVersions=[],attachments=[],today=localDay(),store=engineeringDecisionStore,preview=false}){
 const [record,setRecord]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[draft,setDraft]=useState(null),[filter,setFilter]=useState('all'),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(user?.type!=='admin'||!seasonId)return;
  setRecord(null);setDraft(null);setError('');
  return store.subscribe({db,user,seasonId,onData:setRecord,onError:err=>{setRecord(null);setError(err.message||'Não foi possível consultar o diário.');}});
 },[db,user?.uid,user?.type,seasonId,store]); // identity and role gate
 if(user?.type!=='admin')return null;
 const entries=record?.entries||[],pending=entries.filter(decisionPending);
 const versions=engineeringRecords(robotVersions,attachments,seasonId);
 const open=(item)=>{setError('');setMessage('');setDraft({entry:item||{...emptyDecision(today),id:crypto.randomUUID()},edit:Boolean(item),expectedRevision:record.revision});};
 const submit=async event=>{
  event.preventDefault();setBusy(true);setError('');setMessage('');
  try{
   const input={...draft,entry:validateDecision(draft.entry)};
   const next=await store.save({db,user,seasonId,...input});
   setRecord(next);setDraft(null);setMessage(preview?'Decisão fictícia salva nesta simulação.':'Decisão registrada e confirmada.');
  }catch(issue){setError(issue.message||'Não foi possível confirmar a decisão.');}finally{setBusy(false);}
 };
 const shown=sortDecisions(filter==='pending'?pending:entries);
 return <section className="ng-panel ng-decisions" aria-label="Diário de decisões de engenharia">
  <header className="ng-section-header"><div><p className="ng-eyebrow"><BookOpen size={16}/> Engenharia · memória da equipe</p><h2>Diário de decisões</h2><p>Documente o porquê das escolhas antes que o detalhe se perca. Compare hipóteses e alternativas; registre o resultado real e guarde a referência da evidência. A escolha original permanece no histórico.</p></div></header>
  <p className="ng-status-note">Diário privado do técnico. Não insira nomes, e-mails ou dados pessoais; descreva somente decisões técnicas. {preview?'Dados fictícios; sem envio ao servidor.':''}</p>
  <div className="ng-decisions__toolbar"><div><strong>{entries.length}</strong> decisões · <strong>{pending.length}</strong> aguardam resultado ou evidência</div><div className="ng-decisions__actions">
   <InterfaceButton disabled={!record||busy||Boolean(draft)} variant="primary" onClick={()=>open(null)}><Plus size={16}/> Nova decisão</InterfaceButton>
   <InterfaceButton disabled={!entries.length||busy} onClick={()=>downloadBlob(new Blob([decisionsReport(entries)],{type:'text/plain;charset=utf-8'}),'new-gears-decisoes.txt')}><Download size={16}/> Exportar histórico</InterfaceButton>
  </div></div>
  {error&&<p className="ng-error" role="alert">{error}</p>}{message&&<p role="status" className="ng-status-note">{message}</p>}
  {!record&&!error&&<p role="status">Consultando diário privado…</p>}
  {draft&&<form className="ng-decisions__form" aria-label={draft.edit?'Completar decisão':'Registrar nova decisão'} onSubmit={submit}>
   <h3>{draft.edit?'Completar resultado e evidência':'Registrar a escolha'}</h3>
   {draft.edit&&<p>Para mudar a escolha original, registre uma nova decisão. Aqui você pode complementar seu resultado.</p>}
   {fields.map(([key,label,max],index)=>{
    const locked=draft.edit&&index<6;
    const input={id:'decision-'+key,value:draft.entry[key],maxLength:max,disabled:busy||locked,required:index<5,onChange:event=>setDraft(current=>({...current,entry:{...current.entry,[key]:event.target.value}}))};
    return <div key={key} className="ng-decisions__field"><label htmlFor={input.id}>{label}{index>=5?' (opcional)':''}</label>
    {key==='date'?<input {...input} type="date"/>:key==='version'?<><input {...input} list="ng-decisions-versions" placeholder="Ex.: Garra Âncora · V2"/><datalist id="ng-decisions-versions">{versions.map(v=><option key={v.kind+v.id} value={((v.kind==='robot'?'Robô: ':'Garra: ')+(v.name||'Sem nome')+' · '+(v.version||'Sem versão')).slice(0,140)}/>)}</datalist></>:<textarea {...input} rows={key==='decision'?2:3} placeholder={key==='evidence'?'Ex.: Foto da garra V2 no registro de 17/02; tarefa Testar montagem':undefined}/>}</div>;
   })}
   <div className="ng-decisions__actions"><InterfaceButton disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancelar</InterfaceButton><InterfaceButton disabled={busy} type="submit" variant="primary">{busy?'Salvando…':'Salvar decisão'}</InterfaceButton></div>
  </form>}
  {record&&<><div className="ng-tabs" role="group" aria-label="Filtrar decisões">{[['all','Todas'],['pending','Pendências']].map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
   {!shown.length?<p className="ng-empty"><ClipboardList size={22}/>{filter==='pending'?'Nenhuma decisão com pendência neste diário.':'Nenhuma decisão registrada nesta temporada.'}</p>:<div className="ng-decisions__history">{shown.map(item=><article key={item.id}><header><div><p className="ng-eyebrow">{item.date.split('-').reverse().join('/')}</p><h3>{item.decision}</h3></div><span className={'ng-badge'+(decisionPending(item)?' ng-badge--warning':'')}>{decisionPending(item)?'Pendente':'Resultado + evidência'}</span></header><dl>{fields.filter(([key])=>!['date','decision'].includes(key)).map(([key,label])=><div key={key}><dt>{label}</dt><dd>{item[key]||'Não registrado'}</dd></div>)}</dl><InterfaceButton disabled={busy||Boolean(draft)} onClick={()=>open(item)}>{decisionPending(item)?'Completar registro':'Atualizar resultado'}</InterfaceButton></article>)}</div>}
  </>}
 </section>;
}
