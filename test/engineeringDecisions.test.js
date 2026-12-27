import assert from 'node:assert/strict';
import { emptyDecision, validateDecision, reviseDecisionList, decisionPending, decisionsReport, DECISION_LIMIT } from '../src/utils/engineeringDecisions.js';
export function runEngineeringDecisionsTests(){
 const entry={...emptyDecision('2027-02-17'),id:'a',decision:'Trocar a garra',reason:'Reduzir torção',hypothesis:'Mantém alinhamento',alternative:'Reforço lateral',version:'Garra V2'};
 assert.ok(decisionPending(validateDecision(entry)));
 assert.throws(()=>validateDecision({...entry,date:'2027-02-30'}));
 assert.throws(()=>validateDecision({...entry,decision:''}));
 assert.throws(()=>validateDecision({...entry,hypothesis:'a'.repeat(401)}));
 let list=reviseDecisionList([],entry);
 assert.throws(()=>reviseDecisionList(list,entry));
 assert.throws(()=>reviseDecisionList(list,{...entry,decision:'Outra ideia'},{edit:true}));
 assert.throws(()=>reviseDecisionList([],{...entry,result:'Teste'},{edit:true}));
 list=reviseDecisionList(list,{...entry,result:'4 de 5 testes estáveis',evidence:'Foto da montagem V2',nextStep:'Mais testes'},{edit:true});
 assert.equal(decisionPending(list[0]),false);
 assert.match(decisionsReport(list),/Alternativa: Reforço lateral/);
 assert.match(decisionsReport(list),/Resultado: 4 de 5/);
 assert.throws(()=>reviseDecisionList(Array.from({length:DECISION_LIMIT},(_,i)=>({...entry,id:String(i)})),entry));
}

export async function runEngineeringDecisionPersistenceTests(){
 const {engineeringDecisionStore}=await import('../src/services/engineeringDecisions.js');
 const docs=new Map([['settings/workspace_season',{activeSeasonId:'test'}]]);
 const ref='teamSeasons/test/workspace/engineering-decisions';
 let transactions=0;
 const fake={
  doc:(_db,...path)=>path.join('/'),
  onSnapshot:(path,onData)=>{onData({data:()=>docs.get(path)});return ()=>{};},
  runTransaction:async(_db,operation)=>{
   transactions++;
   const writes=[];
   const result=await operation({get:async path=>({data:()=>docs.get(path)}),set:(path,data)=>writes.push([path,data])});
   for(const [path,data] of writes)docs.set(path,data);
   return result;
  }
 };
 const entry={...emptyDecision('2027-02-17'),id:'a',decision:'Comparar garras',reason:'Torção',hypothesis:'Melhor alinhamento',alternative:'Reforço'};
 const props={db:{},seasonId:'test',user:{type:'admin'},entry,expectedRevision:0,edit:false,store:fake};
 await assert.rejects(engineeringDecisionStore.save({...props,user:{type:'student'}}),/Apenas o técnico/);
 assert.equal(transactions,0);
 const saved=await engineeringDecisionStore.save(props);
 assert.equal(saved.revision,1);
 assert.equal(docs.get(ref).entries[0].id,'a');
 assert.equal(docs.get(ref).seasonId,'test');
 await assert.rejects(engineeringDecisionStore.save(props),/mudou/);
 await assert.rejects(engineeringDecisionStore.save({...props,seasonId:'other'}),/temporada mudou/);
 docs.set('settings/workspace_season',{activeSeasonId:'test',transitionLock:true});
 await assert.rejects(engineeringDecisionStore.save({...props,expectedRevision:1,edit:true}),/encerrada/);
 let result;
 engineeringDecisionStore.subscribe({...props,onData:()=>{throw Error('student read')},user:{type:'student'},onError:e=>{result=e.message}});
 assert.match(result,/Apenas o técnico/);
 engineeringDecisionStore.subscribe({...props,onData:data=>{result=data},onError:e=>{throw e}});
 assert.deepEqual(result,saved);
}
