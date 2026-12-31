import assert from 'node:assert/strict';
import {emptySelectionInput,reviseSelectionRecord,validateSelectionRecord,selectionSummary,SELECTION_CRITERIA} from '../src/utils/selectionCenter.js';
import {selectionCenterStore} from '../src/services/selectionCenter.js';
export async function runSelectionCenterTests(){
 const args={seasonId:'s2027',candidateId:'fictional-01',expectedRevision:0,now:'2027-02-10T15:00:00Z'};
 const data={...emptySelectionInput(),alias:'Candidato fictício A',className:'7º A'};
 const initial=reviseSelectionRecord(null,{action:'save',data},args);
 assert.equal(initial.decision,'pending');assert.equal(selectionSummary([initial]).pending,1);
 const evaluated={...data,evaluations:Object.fromEntries(SELECTION_CRITERIA.map(c=>[c.id,{level:3,date:'2027-02-09',note:'Executou tarefa com autonomia.'}]))};
 const updated=reviseSelectionRecord(initial,{action:'save',data:evaluated},{...args,expectedRevision:1});
 assert.equal(selectionSummary([updated]).complete,1);assert.equal(updated.decision,'pending'); // ratings never decide membership
 assert.throws(()=>reviseSelectionRecord(initial,{action:'save',data:evaluated},args),/mudou/);
 assert.throws(()=>reviseSelectionRecord(initial,{action:'save',data:{...data,decision:'selected'}},{...args,expectedRevision:1}),/justificativa/);
 assert.throws(()=>reviseSelectionRecord(null,{action:'save',data:{...evaluated,evaluations:{autonomy:{level:3,date:'2027-02-11',note:'Teste fictício.'}}}},args),/já realizada/);
 assert.throws(()=>validateSelectionRecord(initial,{seasonId:'other'}),/temporada/);
 const selected=reviseSelectionRecord(updated,{action:'save',data:{...evaluated,decision:'selected',decisionNote:'Decisão do técnico após observação.'}},{...args,expectedRevision:2});
 assert.equal(selectionSummary([selected]).decisions.selected,1);
 const removed=reviseSelectionRecord(selected,{action:'remove'},{...args,expectedRevision:3});
 assert.deepEqual(Object.keys(removed).sort(),['id','kind','removed','revision','seasonId','updatedAt']);assert.equal(selectionSummary([removed]).total,0);
 let readCalled=false;
 selectionCenterStore.subscribe({user:{type:'student'},seasonId:'s2027',onData:()=>{throw Error('not allowed');},onError:e=>assert.match(e.message,/Somente/),store:{collection:()=>{readCalled=true;}}});assert.equal(readCalled,false);
 await assert.rejects(selectionCenterStore.save({user:{type:'student'},seasonId:'s2027',candidateId:'fictional-01'}),/Somente/);
 let replaced;
 const adapter={doc:(_, ...path)=>path.join('/'),runTransaction:async(_,fn)=>fn({get:async ref=>({data:()=>ref==='settings/workspace_season'?{activeSeasonId:'s2027'}:selected}),set:(ref,data)=>{replaced={ref,data};}})};
 await selectionCenterStore.save({db:{},user:{type:'admin'},seasonId:'s2027',candidateId:'fictional-01',expectedRevision:3,input:{action:'remove'},store:adapter,now:args.now});
 assert.equal(replaced.ref,'teamSeasons/s2027/workspace/selection-candidate-fictional-01');assert.deepEqual(replaced.data,removed);
}
