import { useEffect,useMemo,useState } from 'react';
import { Boxes,ClipboardCheck,Download,History,Plus,Search,ToolCase,Wrench } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { downloadBlob } from '../utils/download';
import { emptyInventory,inventoryBalances,inventoryReport,INVENTORY_CATEGORIES as CATEGORIES,INVENTORY_STATES as STATES,MAX_INVENTORY_EVENTS,MAX_INVENTORY_ITEMS } from '../utils/teamInventory';
import { teamInventoryStore } from '../services/teamInventory';
import './TeamInventory.css';
const localDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const options=values=>Object.entries(values).map(([key,label])=><option key={key} value={key}>{label}</option>);
const kindLabel={entry:'Entrada',move:'Movimentação',note:'Observação'};
const newItem=()=>({id:crypto.randomUUID(),name:'',category:'parts',reference:'',location:''});
const newEvent=(itemId,date,kind='entry')=>({id:crypto.randomUUID(),itemId,date,kind,from:kind==='move'?'available':'',to:kind==='note'?'':'available',quantity:kind==='note'?0:'',note:''});

export default function TeamInventory({db,user,seasonId,today=localDate(),store=teamInventoryStore,preview=false}){
 const [record,setRecord]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[query,setQuery]=useState(''),[category,setCategory]=useState('all'),[condition,setCondition]=useState('all'),[historyItem,setHistoryItem]=useState('all'),[draft,setDraft]=useState(null),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  if(user?.type!=='admin'||!seasonId)return;
  setRecord(null);setDraft(null);setError('');
  return store.subscribe({db,user,seasonId,onData:setRecord,onError:err=>{setError(err.message||'Não foi possível consultar o inventário.');setRecord(null);}});
 },[db,user?.uid,user?.type,seasonId,store,retry]);
 const items=record?.items||[],events=record?.events||[];
 const balances=useMemo(()=>inventoryBalances(record?.items||[],record?.events||[]),[record]);
 const totals=items.reduce((acc,item)=>{for(const key of Object.keys(STATES))acc[key]+=balances.get(item.id)[key];return acc;},Object.fromEntries(Object.keys(STATES).map(key=>[key,0])));
 if(user?.type!=='admin')return null;
 const shown=items.filter(item=>(category==='all'||item.category===category)&&(condition==='all'||balances.get(item.id)[condition]>0)&&(!query.trim()||[item.name,item.reference,item.location].join(' ').toLowerCase().includes(query.trim().toLowerCase())));
 const start=(mode,item)=>{
  if(!record)return;
  const material=mode==='new'?newItem():item;
  setError('');setNotice('');
  const event=newEvent(material.id,today,mode==='new'||mode==='entry'?'entry':mode==='move'?'move':'note');
  if(mode==='move'){event.from=Object.keys(STATES).find(key=>balances.get(material.id)[key]>0)||'available';event.to=event.from==='available'?'in_use':'available';}
  setDraft({mode,item:{...material},event,expectedRevision:record.revision});
 };
 const updateEvent=(key,value)=>setDraft(previous=>({...previous,event:{...previous.event,[key]:value}}));
 const updateItem=(key,value)=>setDraft(previous=>({...previous,item:{...previous.item,[key]:value}}));
 const submit=async e=>{
  e.preventDefault();if(busy)return;setBusy(true);setError('');
  try{
   const result=await store.save({db,user,seasonId,item:['new','edit'].includes(draft.mode)?draft.item:undefined,editMetadata:draft.mode==='edit',event:{...draft.event,quantity:Number(draft.event.quantity)},expectedRevision:draft.expectedRevision});
   setRecord(result);setDraft(null);setNotice(preview?'Alteração fictícia confirmada nesta simulação.':'Registro confirmado no inventário.');
  }catch(issue){setError(issue.message||'Não foi possível salvar a alteração.');}finally{setBusy(false);}
 };
 const inStock=Object.keys(STATES).filter(key=>key!=='retired').reduce((sum,key)=>sum+totals[key],0);
 const attention=totals.review+totals.defect+totals.maintenance;
 const history=events.filter(e=>historyItem==='all'||e.itemId===historyItem).slice().reverse();
 return <section className="ng-panel ng-inventory" aria-label="Inventário e manutenção">
  <header className="ng-section-header"><div><p className="ng-eyebrow"><Boxes size={17}/> Oficina · patrimônio da temporada</p><h2>Inventário e manutenção</h2><p>Registre o que a equipe conferiu de verdade, acompanhe os materiais à disposição e mantenha o histórico de defeitos e manutenção.</p></div></header>
  <p className="ng-status-note">{preview?'Simulação: registre itens fictícios. Nenhum dado real é acessado.':'Acesso privado do técnico. O inventário começa vazio até a conferência física; nenhum saldo foi presumido.'} Separe itens danificados ou suspeitos e siga o procedimento de manutenção autorizado da escola. Não use o sistema para orientar reparos de baterias ou componentes elétricos.</p>
  <div className="ng-inventory-metrics">{[['Tipos cadastrados',items.length],['Unidades não baixadas',inStock],['Disponíveis',totals.available],['Atenção / manutenção',attention]].map(([label,count])=><div key={label}><small>{label}</small><strong>{record?count:'—'}</strong></div>)}</div>
  <div className="ng-inventory-actions"><InterfaceButton variant="primary" disabled={!record||busy||Boolean(draft)||items.length>=MAX_INVENTORY_ITEMS||events.length>=MAX_INVENTORY_EVENTS} onClick={()=>start('new')}><Plus size={16}/> Cadastrar material</InterfaceButton><InterfaceButton disabled={!record||!items.length} onClick={()=>downloadBlob(new Blob([inventoryReport(record)],{type:'text/csv;charset=utf-8'}),'new-gears-inventario.csv')}><Download size={16}/> Exportar inventário e histórico</InterfaceButton></div>
  {error&&<div role="alert" className="ng-error">{error} {!record&&<InterfaceButton onClick={()=>setRetry(i=>i+1)}>Tentar novamente</InterfaceButton>}</div>}
  {notice&&<p role="status">{notice}</p>}
  {!record&&!error&&<p role="status">Consultando inventário privado…</p>}
  {record&&<p className="ng-inventory-caption">{items.length}/{MAX_INVENTORY_ITEMS} materiais · {events.length}/{MAX_INVENTORY_EVENTS} registros de histórico. Os limites evitam sobrecarregar o plano gratuito; nenhum registro é excluído automaticamente.</p>}
  {draft&&<form className="ng-inventory-form" aria-label="Registrar inventário" onSubmit={submit}>
    <h3>{{new:'Cadastrar material conferido',edit:'Corrigir cadastro',entry:'Registrar entrada',move:'Alterar situação',note:'Registrar observação de manutenção'}[draft.mode]}</h3>
    <div className="ng-inventory-fields">
      {['new','edit'].includes(draft.mode)&&<><label>Nome do material<input value={draft.item.name} required maxLength={100} onChange={e=>updateItem('name',e.target.value)} placeholder="Ex.: Motor angular grande SPIKE"/></label><label>Categoria<select aria-label="Categoria do material" value={draft.item.category} onChange={e=>updateItem('category',e.target.value)}>{options(CATEGORIES)}</select></label><label>Identificação / etiqueta (opcional)<input value={draft.item.reference} maxLength={100} onChange={e=>updateItem('reference',e.target.value)} placeholder="Ex.: kit 03 ou etiqueta patrimonial"/></label><label>Local de guarda (opcional)<input value={draft.item.location} maxLength={100} onChange={e=>updateItem('location',e.target.value)} placeholder="Ex.: gaveta A"/></label></>}
      {!['new','edit'].includes(draft.mode)&&<p><strong>{draft.item.name}</strong></p>}
      <label>Data da conferência ou alteração<input type="date" value={draft.event.date} required onChange={e=>updateEvent('date',e.target.value)}/></label>
      {draft.event.kind==='move'&&<label>Situação de origem<select aria-label="Situação de origem" value={draft.event.from} onChange={e=>{setDraft(previous=>({...previous,event:{...previous.event,from:e.target.value,to:e.target.value==='available'?'in_use':'available'}}))}}>{Object.entries(STATES).filter(([key])=>balances.get(draft.item.id)?.[key]>0).map(([key,label])=><option key={key} value={key}>{label} ({balances.get(draft.item.id)[key]})</option>)}</select></label>}
      {draft.event.kind!=='note'&&<><label>Situação de destino<select aria-label="Situação de destino" value={draft.event.to} onChange={e=>updateEvent('to',e.target.value)}>{Object.entries(STATES).filter(([key])=>draft.event.kind==='entry'?key!=='retired':key!==draft.event.from).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label>Quantidade de unidades<input type="number" min="1" max={draft.event.kind==='move'?balances.get(draft.item.id)?.[draft.event.from]||1:10000} step="1" value={draft.event.quantity} required onChange={e=>updateEvent('quantity',e.target.value)}/></label></>}
      <label className="ng-inventory-wide">Motivo, observação ou resultado<textarea rows={3} required maxLength={350} value={draft.event.note} onChange={e=>updateEvent('note',e.target.value)} placeholder={draft.mode==='new'?'Ex.: contagem física realizada no início da temporada.':'Ex.: falha observada, item separado e encaminhado para revisão.'}/></label>
    </div>
    {draft.event.kind==='move'&&draft.event.to==='retired'&&<p className="ng-status-note">A baixa preserva o histórico e retira a quantidade do saldo não baixado; não autoriza descarte físico. Só selecione após a conferência e autorização da escola.</p>}
    <div className="ng-inventory-actions"><InterfaceButton disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Cancelar</InterfaceButton><InterfaceButton type="submit" variant="primary" disabled={busy}>{busy?'Confirmando…':'Salvar registro de inventário'}</InterfaceButton></div>
  </form>}
  {record&&<><div className="ng-inventory-filters"><label><Search size={14}/> Buscar material<input value={query} type="search" onChange={e=>setQuery(e.target.value)} placeholder="Nome, etiqueta, local…"/></label><label>Categoria<select aria-label="Categoria" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">Todas</option>{options(CATEGORIES)}</select></label><label>Situação<select aria-label="Situação" value={condition} onChange={e=>setCondition(e.target.value)}><option value="all">Todas</option>{options(STATES)}</select></label></div>
  <div className="ng-inventory-list">{shown.length===0?<p className="ng-empty"><ClipboardCheck size={21}/>{items.length?'Nenhum material neste filtro.':'Nenhum material cadastrado. Faça uma conferência física e comece o inventário.'}</p>:shown.map(item=><article key={item.id}><header><div><small>{CATEGORIES[item.category]}</small><h3>{item.name}</h3><p>{[item.reference,item.location].filter(Boolean).join(' · ')}</p></div><InterfaceButton disabled={busy||Boolean(draft)||events.length>=MAX_INVENTORY_EVENTS} onClick={()=>start('edit',item)}>Corrigir cadastro</InterfaceButton></header><dl>{Object.keys(STATES).map(key=><div key={key} data-state={key}><dt>{STATES[key]}</dt><dd>{balances.get(item.id)[key]}</dd></div>)}</dl><div className="ng-inventory-actions"><InterfaceButton disabled={busy||Boolean(draft)||events.length>=MAX_INVENTORY_EVENTS} onClick={()=>start('entry',item)}><Plus size={15}/> Entrada</InterfaceButton><InterfaceButton disabled={busy||Boolean(draft)||events.length>=MAX_INVENTORY_EVENTS||!Object.keys(STATES).some(key=>balances.get(item.id)[key]>0)} onClick={()=>start('move',item)}><ToolCase size={15}/> Alterar situação</InterfaceButton><InterfaceButton disabled={busy||Boolean(draft)||events.length>=MAX_INVENTORY_EVENTS} onClick={()=>start('note',item)}><Wrench size={15}/> Registrar manutenção</InterfaceButton><button className="ng-text-link" type="button" onClick={()=>setHistoryItem(item.id)}>Filtrar histórico</button></div></article>)}</div>
  <div className="ng-inventory-history"><h3><History size={17}/> Histórico de movimentações e manutenção</h3><label>Material no histórico<select aria-label="Material no histórico" value={historyItem} onChange={e=>setHistoryItem(e.target.value)}><option value="all">Todos os materiais</option>{items.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
  {!history.length?<p>Nenhum registro de histórico nesta seleção.</p>:<details open={history.length<15}><summary>{history.length} registro(s) · abrir histórico</summary>{history.map(e=><article key={e.id}><strong>{e.date.split('-').reverse().join('/')} · {items.find(item=>item.id===e.itemId)?.name}</strong><small>{kindLabel[e.kind]}{e.kind!=='note'?` · ${e.quantity} un. · ${e.from?STATES[e.from]+' → ':''}${STATES[e.to]}`:''}</small><p>{e.note}</p></article>)}</details>}</div></>}
 </section>;
}
