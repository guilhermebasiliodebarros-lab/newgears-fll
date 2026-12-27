import { validDate } from './teamProcesses.js';
export const INVENTORY_CATEGORIES={parts:'Peças e conectores',motor:'Motores',hub:'Hubs/controladores',battery:'Baterias e carregadores',gripper:'Garras e acessórios',sensor:'Sensores',kit:'Kits e maletas',tools:'Ferramentas',other:'Outros'};
export const INVENTORY_STATES={available:'Disponível',in_use:'Em uso',review:'Aguardando revisão',defect:'Com defeito',maintenance:'Em manutenção',retired:'Baixado / fora de uso'};
export const MAX_INVENTORY_ITEMS=100,MAX_INVENTORY_EVENTS=400;
export const emptyInventory=()=>({revision:0,items:[],events:[]});
const text=(v,max,label,required=false)=>{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('Confira '+label+'.');return v.trim()};
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(value);
const count=n=>Number.isInteger(n)&&n>=1&&n<=10000;
const status=v=>typeof v==='string'&&Object.hasOwn(INVENTORY_STATES,v);
export function inventoryItem(input){
 if(!input||!validId(input.id)||!Object.hasOwn(INVENTORY_CATEGORIES,input.category))throw Error('Selecione uma categoria válida.');
 return {id:input.id,category:input.category,name:text(input.name,100,'o nome do material',true),reference:text(input.reference||'',100,'a identificação'),location:text(input.location||'',100,'o local de guarda')};
}
export function inventoryEvent(input){
 if(!input||!validId(input.id)||!validId(input.itemId)||!validDate(input.date))throw Error('Confira a identificação e data do registro.');
 const {kind,from,to,quantity}=input;
 if(!['entry','move','note'].includes(kind)||(kind==='entry'&&(from!==''||!status(to)||to==='retired'||!count(quantity)))||(kind==='move'&&(!status(from)||!status(to)||from===to||!count(quantity)))||(kind==='note'&&(from!==''||to!==''||quantity!==0)))throw Error('Confira a origem, destino e quantidade.');
 return {id:input.id,itemId:input.itemId,date:input.date,kind,from,to,quantity,note:text(input.note,1200,'o motivo, observação ou resultado',true)};
}
export function inventoryBalances(items,events){
 const balances=new Map(items.map(item=>[item.id,Object.fromEntries(Object.keys(INVENTORY_STATES).map(key=>[key,0]))]));
 for(const entry of events){
  const stock=balances.get(entry.itemId);if(!stock)throw Error('Registro de material inexistente.');
  if(entry.kind==='note')continue;
  if(entry.kind==='move'){if(stock[entry.from]<entry.quantity)throw Error('Quantidade superior ao saldo na origem. Confira a contagem antes de registrar.');stock[entry.from]-=entry.quantity;}
  stock[entry.to]+=entry.quantity;
  if(stock[entry.to]>10000)throw Error('Limite de quantidade excedido.');
 }
 return balances;
}
export function readInventory(data,seasonId){
 if(!data)return emptyInventory();
 if(data.seasonId!==seasonId||!Number.isSafeInteger(data.revision)||data.revision<1||!Array.isArray(data.items)||!Array.isArray(data.events)||data.items.length>MAX_INVENTORY_ITEMS||data.events.length>MAX_INVENTORY_EVENTS)throw Error('Inventário inválido ou de outra temporada.');
 const items=data.items.map(inventoryItem),events=data.events.map(inventoryEvent);
 if(new Set(items.map(i=>i.id)).size!==items.length||new Set(events.map(i=>i.id)).size!==events.length)throw Error('Inventário com registros duplicados.');
 inventoryBalances(items,events);return {revision:data.revision,items,events};
}
export function updateInventory(record,{item,event,editMetadata=false}){
 if(record.events.length>=MAX_INVENTORY_EVENTS)throw Error('O histórico atingiu o limite desta temporada. Exporte-o e preserve os dados antes de continuar.');
 let e=inventoryEvent(event);
 if(record.events.some(row=>row.id===e.id))throw Error('Registro duplicado.');
 let items=record.items;
 if(item){
  const clean=inventoryItem(item);
  const previous=items.find(row=>row.id===clean.id);
  if(editMetadata){
   if(!previous||e.kind!=='note'||e.itemId!==clean.id)throw Error('Registro de correção inválido.');
   const changes=['name','category','reference','location'].filter(key=>previous[key]!==clean[key]);
   if(!changes.length)throw Error('Nenhuma informação mudou.');
   const labels={name:'Nome',category:'Categoria',reference:'Identificação',location:'Local'};
   e=inventoryEvent({...e,note:'Cadastro atualizado. '+changes.map(key=>labels[key]+': '+(previous[key]||'—')+' → '+(clean[key]||'—')).join('; ')+'. Motivo: '+e.note});
   items=items.map(row=>row.id===clean.id?clean:row);
  }else{
   if(items.length>=MAX_INVENTORY_ITEMS)throw Error('O inventário atingiu o limite de materiais nesta temporada.');
   if(previous)throw Error('Material já cadastrado.');
   if(e.kind!=='entry'||e.itemId!==clean.id)throw Error('Informe uma contagem inicial válida.');
   items=[...items,clean];
  }
 }
 const events=[...record.events,e];inventoryBalances(items,events);
 const next={revision:record.revision+1,items,events};
 // Leave space for Firestore document and indexing overhead; retain the complete history.
 if(new TextEncoder().encode(JSON.stringify(next)).length>650000)throw Error('O histórico atingiu o limite de armazenamento seguro da temporada. Exporte-o e preserve os dados.');
 return next;
}
export function inventoryReport(record){
 const balances=inventoryBalances(record.items,record.events);
 const escape=value=>'"'+String(value??'').replaceAll('"','""')+'"';
 const safe=value=>escape(/^[=+\-@\t\r]/.test(String(value).trimStart())?"'"+value:value);
 const columns=['Material','Categoria','Identificação','Local',...Object.values(INVENTORY_STATES)];
 const rows=record.items.map(item=>[item.name,INVENTORY_CATEGORIES[item.category],item.reference,item.location,...Object.keys(INVENTORY_STATES).map(key=>balances.get(item.id)[key])]);
 const history=record.events.map(event=>[event.date,record.items.find(item=>item.id===event.itemId)?.name||'',event.kind==='entry'?'Entrada':event.kind==='move'?'Movimentação':'Observação',INVENTORY_STATES[event.from]||'',INVENTORY_STATES[event.to]||'',event.quantity,event.note]);
 return '\uFEFF'+[columns,...rows,[],['Data','Material','Tipo','Origem','Destino','Quantidade','Observação'],...history].map(row=>row.map(safe).join(';')).join('\r\n');
}
