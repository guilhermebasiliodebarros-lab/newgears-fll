import {useEffect,useState,useRef} from 'react';
import {ClipboardCheck,Plus,Users,Lock,Edit3} from 'lucide-react';
import {DialogSurface,InterfaceButton} from './InterfacePrimitives';
import {selectionCenterStore} from '../services/selectionCenter';
import {emptySelectionInput,SELECTION_CRITERIA,SELECTION_LEVELS,SELECTION_DECISIONS,MAX_SELECTION_CANDIDATES,selectionSummary,reviseSelectionRecord} from '../utils/selectionCenter';
import {teamDay,showDay} from '../utils/seasonManagement';
import './SelectionCenter.css';

function CandidateForm({row,today,onSave,onClose,busy}){
 const [data,setData]=useState(()=>row?{alias:row.alias,className:row.className,evaluations:row.evaluations,decision:row.decision,decisionNote:row.decisionNote}:emptySelectionInput());
 const modify=(key,value)=>setData(old=>({...old,[key]:value}));
 const evaluation=(id,key,value)=>setData(old=>({...old,evaluations:{...old.evaluations,[id]:{level:1,date:today,note:'',...old.evaluations[id],[key]:value}}}));
 const clear=id=>setData(old=>{const evaluations={...old.evaluations};delete evaluations[id];return {...old,evaluations};});
 return <form className="ng-selection-form" onSubmit={e=>{e.preventDefault();onSave({action:'save',data});}}>
  <p>Use nome curto ou código. Não registre CPF, contato, diagnóstico ou informações íntimas. Na prévia, use apenas nomes inventados.</p>
  <label>Nome curto ou apelido<input required minLength={2} maxLength={80} value={data.alias} onChange={e=>modify('alias',e.target.value)}/></label>
  <label>Turma (opcional)<input maxLength={30} value={data.className} onChange={e=>modify('className',e.target.value)} placeholder="Ex.: 7º A"/></label>
  <h3>Observações por dinâmica</h3><p>Observe a execução real e o contexto da atividade. Em branco significa não observado, não nota zero. A escala descreve o apoio necessário naquela atividade, não o valor do aluno.</p>
  {SELECTION_CRITERIA.map(c=>{const v=data.evaluations[c.id];return <fieldset key={c.id}><legend>{c.label}</legend><p>{c.prompt}</p><label>Nível observado<select aria-label={c.label+' — nível'} value={v?.level??''} onChange={e=>e.target.value?evaluation(c.id,'level',Number(e.target.value)):clear(c.id)}><option value="">Não observado</option>{Object.entries(SELECTION_LEVELS).map(([key,value])=><option key={key} value={key}>{key} · {value}</option>)}</select></label>{v&&<><label>Data da dinâmica<input type="date" value={v.date} max={today} required onChange={e=>evaluation(c.id,'date',e.target.value)}/></label><label>O que foi observado?<textarea required minLength={5} maxLength={260} rows={2} value={v.note} onChange={e=>evaluation(c.id,'note',e.target.value)} placeholder="Descreva uma ação concreta, sem rótulos pessoais."/></label></>}</fieldset>;})}
  <h3>Decisão humana</h3><p>A escolha é do técnico. Não há ranking, corte automático ou criação automática de cadastro, XP, nota ou aviso.</p>
  <label>Situação da seletiva<select value={data.decision} onChange={e=>modify('decision',e.target.value)}>{Object.entries(SELECTION_DECISIONS).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label>
  <label>Justificativa / próximo passo<textarea required={data.decision!=='pending'} minLength={data.decision==='pending'?0:5} maxLength={350} value={data.decisionNote} rows={3} onChange={e=>modify('decisionNote',e.target.value)} placeholder="Ex.: observar comunicação numa nova atividade."/></label>
  <div className="ng-selection-actions"><InterfaceButton disabled={busy} onClick={onClose}>Cancelar</InterfaceButton><InterfaceButton variant="primary" type="submit" disabled={busy}>{busy?'Confirmando…':'Salvar ficha'}</InterfaceButton></div>
 </form>;
}
function CandidateCard({row,onOpen,editable}){
 return <article className="ng-selection-card"><header><div><h4>{row.alias}</h4><p>{row.className||'Turma não informada'} · {Object.keys(row.evaluations).length}/{SELECTION_CRITERIA.length} observadas</p></div><span className="ng-selection-pill">{SELECTION_DECISIONS[row.decision]}</span></header>
 <div className="ng-selection-criteria">{SELECTION_CRITERIA.map(c=>{const v=row.evaluations[c.id];return <div key={c.id}><strong>{c.label}</strong><span>{v?v.level+' · '+SELECTION_LEVELS[v.level]:'Não observado'}</span>{v&&<small>{showDay(v.date)} · {v.note}</small>}</div>;})}</div>
 {row.decisionNote&&<p><strong>Justificativa / próximo passo:</strong> {row.decisionNote}</p>}
 <div className="ng-selection-actions"><InterfaceButton disabled={!editable} onClick={()=>onOpen({row,mode:'edit'})}><Edit3 size={15}/> Revisar ficha</InterfaceButton><InterfaceButton disabled={!editable} onClick={()=>onOpen({row,mode:'remove'})}>Remover dados da ficha</InterfaceButton></div></article>;
}
export default function SelectionCenter({db,user,seasonId,today=teamDay(),store=selectionCenterStore,preview=false}){
 const [snapshot,setSnapshot]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0),[dialog,setDialog]=useState(null),[busy,setBusy]=useState(false),[saveError,setSaveError]=useState(''),[message,setMessage]=useState(''),[search,setSearch]=useState(''),[filter,setFilter]=useState('all');
 const scope=JSON.stringify([user?.uid,user?.type,seasonId,retry]);
 const active=user?.type==='admin'&&Boolean(seasonId)&&(db||preview);
 useEffect(()=>{if(!active)return;let live=true;const stop=store.subscribe({db,user,seasonId,onData:data=>{if(live){setSnapshot({...data,scope});setError('');}},onError:e=>{if(live){setSnapshot({scope,ready:false,rows:[]});setError(e.message||'Erro ao consultar a seletiva.');}}});return()=>{live=false;stop();};},[db,scope,active,store,seasonId]);
 const ready=snapshot?.scope===scope&&snapshot.ready,editable=ready&&!busy;
 const rows=ready?snapshot.rows:[],candidates=rows.filter(row=>!row.removed),summary=selectionSummary(candidates);
 const shown=candidates.filter(row=>(filter==='all'||row.decision===filter)&&[row.alias,row.className].some(value=>value.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))).sort((a,b)=>a.alias.localeCompare(b.alias,'pt-BR'));
 const open=next=>{setMessage('');setSaveError('');setDialog({...next,scope});};
 const save=async input=>{if(!dialog||dialog.scope!==scope||!editable)return;setBusy(true);setSaveError('');try{await store.save({db,user,seasonId,candidateId:dialog.row?.id||dialog.id,expectedRevision:dialog.row?.revision||0,input});setDialog(null);setMessage(preview?'Alteração fictícia salva.':'Alteração confirmada.');}catch(e){setSaveError(e.message||'Não foi possível confirmar a alteração.');}finally{setBusy(false);}};
 if(user?.type!=='admin')return null;
 return <section className="ng-panel ng-selection" aria-label="Central da Seletiva"><header className="ng-section-header"><div><p className="ng-eyebrow"><ClipboardCheck size={16}/> Gestão · próxima equipe</p><h3>Central da Seletiva</h3><p>Organize candidaturas e observações das dinâmicas da temporada, antes de cadastrar os integrantes da equipe.</p></div><InterfaceButton variant="primary" disabled={!editable||snapshot?.partial||rows.length>=MAX_SELECTION_CANDIDATES} onClick={()=>open({mode:'edit',id:crypto.randomUUID()})}><Plus size={16}/> Nova ficha</InterfaceButton></header>
 <p className="ng-selection-notice"><Lock size={16}/> Área privada do técnico, separada das contas de alunos e do portal de família. As atividades são um roteiro interno, não exigências oficiais do torneio. Nenhuma decisão é automática.</p>
 {preview&&<p className="ng-selection-notice">Ambiente fictício desta aba, sem salvar dados reais ou enviar avisos.</p>}
 {!ready&&<p role="status">Aguardando dados confirmados da temporada. Nenhuma ficha desatualizada será exibida.</p>}
 {error&&<p role="alert" className="ng-error">{error} <InterfaceButton onClick={()=>setRetry(n=>n+1)}>Tentar novamente</InterfaceButton></p>}
 {ready&&<>{snapshot.partial&&<p className="ng-selection-notice">Consulta parcial: os números se referem apenas às fichas localizadas.</p>}{rows.length>=MAX_SELECTION_CANDIDATES&&<p className="ng-selection-notice">Limite de fichas da temporada atingido.</p>}
 <div className="ng-selection-counts">{[['Fichas localizadas',summary.total],['Dinâmicas observadas (todas)',summary.complete],['Observações pendentes',summary.pending],['Selecionados manualmente',summary.decisions.selected]].map(([name,count])=><div key={name}><span>{name}</span><strong>{count}</strong></div>)}</div>
 <div className="ng-selection-filter"><label>Buscar candidato ou turma<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Filtrar situação<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Todas as situações</option>{Object.entries(SELECTION_DECISIONS).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label></div>
 {!candidates.length?<div className="ng-selection-empty"><Users size={25}/><strong>Nenhuma ficha registrada nesta temporada.</strong><p>Crie a primeira ficha quando começar a seletiva.</p></div>:!shown.length?<p>Nenhuma ficha encontrada.</p>:<div className="ng-selection-grid">{shown.map(row=><CandidateCard key={row.id} {...{row,editable,onOpen:open}}/>)}</div>}</>}
 {message&&<p role="status">{message}</p>}
 {dialog&&dialog.scope===scope&&<DialogSurface closeButton label={dialog.mode==='remove'?'Remover dados da ficha':dialog.row?'Revisar ficha':'Nova ficha'} className="ng-selection-dialog" onClose={()=>{if(!busy)setDialog(null);}}><h2>{dialog.mode==='remove'?'Remover dados da ficha':dialog.row?'Revisar ficha':'Nova ficha'}</h2>{saveError&&<p role="alert" className="ng-error">{saveError}</p>}{dialog.mode==='remove'?<><p>Remover {dialog.row.alias} da lista e limpar definitivamente os dados desta ficha ativa? Cópias anteriores, se existentes, não são alteradas.</p><div className="ng-selection-actions"><InterfaceButton disabled={busy} onClick={()=>setDialog(null)}>Cancelar</InterfaceButton><InterfaceButton disabled={!editable} onClick={()=>save({action:'remove'})}>Confirmar remoção</InterfaceButton></div></>:<CandidateForm row={dialog.row} today={today} onSave={save} onClose={()=>setDialog(null)} busy={!editable}/>}</DialogSurface>}
 </section>;
}
// Fictitious data stays in the preview model, not Firestore. A stable adapter survives renders.
export function SelectionCenterDemo({model,save,seasonId,today}){
 const ref=useRef({model,save});ref.current={model,save};
 const [store]=useState(()=>{
  const listeners=new Set();const notify=()=>{const rows=Object.values(ref.current.model.selectionDemo||{});for(const listener of listeners)listener({ready:true,rows:rows.slice(0,MAX_SELECTION_CANDIDATES),partial:rows.length>MAX_SELECTION_CANDIDATES});};
  return {subscribe:({onData})=>{listeners.add(onData);notify();return()=>listeners.delete(onData);},save:async({candidateId,seasonId,expectedRevision,input})=>{const current=ref.current,rows=current.model.selectionDemo||{};const next=reviseSelectionRecord(rows[candidateId],input,{candidateId,seasonId,expectedRevision,now:today+'T12:00:00Z'});const modelNext={...current.model,selectionDemo:{...rows,[candidateId]:next}};current.save(modelNext);ref.current={...current,model:modelNext};notify();return next;}};
 });
 return <SelectionCenter key={model.scope} user={{type:'admin'}} seasonId={seasonId} today={today} store={store} preview/>;
}
