import assert from 'node:assert/strict';
import {guardianSourceCounts,emptyGuardianSummary,validateGuardianSummary,validGuardianEmail,guardianPortalLink} from '../src/utils/guardianPortal.js';
import {guardianPortalStore,readGuardianPortal} from '../src/services/guardianPortal.js';
import {memoryStore} from './teamProcesses.test.js';
export async function runGuardianPortalTests(){
 const student={id:'a',name:'Fictício A'},seasonId='demo',today='2027-02-10',id='12345678-1234-4123-8123-123456789abc';
 const base=emptyGuardianSummary(student,today);
 assert.equal(base.displayName,'Fictício');assert.equal(base.tasksTotal,null);
 assert.throws(()=>validateGuardianSummary({...base,tasksDone:4,tasksTotal:3}));
 assert.throws(()=>validateGuardianSummary({...base,periodEnd:'2027-02-30'}));
 assert.equal(validGuardianEmail('person@example.invalid'),true);assert.equal(validGuardianEmail('x/y@example.invalid'),false);
 assert.match(guardianPortalLink(id,'https://example.invalid'),/\?portal=/);
 const result=guardianSourceCounts({student,seasonId,periodStart:today,periodEnd:today,tasksReady:true,attendanceReady:true,
 tasks:[{id:'a',seasonId,participants:[{id:'a',name:'Fictício A'}],status:'done',completedAt:today},{id:'b',seasonId,author:'Fictício A',status:'done',completedAt:today},{id:'c',seasonId,participants:[{id:'b',name:'Fictício A'}],status:'done',completedAt:today}],
 sessions:[{seasonId,date:today,entries:{a:{status:'present',note:'PRIVATE'},b:{status:'absent'}}},{seasonId:'other',date:today,entries:{a:{status:'present'}}},{seasonId,date:today,entries:{a:{status:'excused',note:'PRIVATE'}}}]});
 assert.deepEqual(result,{tasksDone:1,tasksTotal:1,attendancePresent:1,attendanceTotal:1});
 const memory=memoryStore({'settings/workspace_season':{activeSeasonId:seasonId},'students/a':{name:'Fictício A',status:'active'}});
 const store={...memory.store,serverTimestamp:()=>123,getDoc:async ref=>({data:()=>memory.records.get(ref.path),exists:()=>memory.records.has(ref.path)})};
 const opts={db:{},user:{type:'admin'},studentId:'a',seasonId,store};
 assert.equal(await guardianPortalStore.publish({...opts,record:{...base,learning:'Exemplo fictício'},newId:()=>id}),id);
 assert.equal(memory.records.get('guardianPortalLinks/a/seasons/demo').portalId,id);
 assert.equal(memory.records.get('guardianPortals/'+id).studentId,undefined);
 assert.equal((await readGuardianPortal({db:{},id,store})).learning,'Exemplo fictício');
 await assert.rejects(guardianPortalStore.publish({...opts,record:base,newId:()=>id}),/atualizado/);
 await assert.rejects(guardianPortalStore.publish({...opts,user:{type:'student'},record:base}),/Apenas o técnico/);
 await guardianPortalStore.grant({...opts,id,email:'PAI@EXAMPLE.INVALID',role:'family',active:true});
 assert.equal(memory.records.get('guardianPortalRegistry/'+id+'/grants/pai@example.invalid').active,true);
 await guardianPortalStore.grant({...opts,id,email:'pai@example.invalid',role:'family',active:false});
 assert.equal(memory.records.get('guardianPortalRegistry/'+id+'/grants/pai@example.invalid').active,false);
 await guardianPortalStore.setActive({...opts,id,active:false});
 assert.equal(memory.records.get('guardianPortalRegistry/'+id).active,false);
}
if(process.argv[1]?.endsWith('guardianPortal.test.js'))runGuardianPortalTests().then(()=>console.log('ok - guardianPortal')).catch(e=>{console.error(e);process.exitCode=1;});
