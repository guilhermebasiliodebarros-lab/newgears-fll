import assert from 'node:assert/strict';
import { appendSkillHistory, emptySkills, validateSkills, suggestedPractice, skillComparison, skillHistoryDate } from '../src/utils/teamSkills.js';
import { saveTeamSkills, subscribeTeamSkills } from '../src/services/teamSkills.js';
import { memoryStore } from './teamProcesses.test.js';
export async function runTeamSkillsTests(){
  let initial=emptySkills();
  assert.equal(initial.levels.build,'unobserved');
  assert.notEqual(initial.levels,emptySkills().levels);
  initial.levels.code='learning';
  initial.goal='  Aprender a explicar o código. ';
  assert.equal(validateSkills(initial).goal,'Aprender a explicar o código.');
  assert.equal(suggestedPractice(initial).title,'Programação');
  const legacy={...initial,levels:{...initial.levels}};delete legacy.levels.autonomy;delete legacy.evidence;
  assert.equal(validateSkills(legacy).levels.autonomy,'unobserved');
  assert.equal(validateSkills(legacy).evidence,'');
  assert.deepEqual(skillComparison({...initial,levels:{...initial.levels,autonomy:'learning'}},legacy),[{id:'autonomy',title:'Autonomia',from:'unobserved',to:'learning'}]);
  assert.equal(skillHistoryDate(null),'Data não registrada');
  assert.throws(()=>validateSkills({...initial,levels:{...initial.levels,ranking:'top'}}));
  assert.throws(()=>validateSkills({...initial,goal:'a'.repeat(351)}));
  assert.throws(()=>validateSkills({...initial,rotation:'automatically assigned'}));
  const memory=memoryStore({'settings/workspace_season':{activeSeasonId:'2027'},'students/a':{name:'Fictícia',status:'active'}});
  const store={...memory.store,serverTimestamp:()=>123};
  const opts={db:{},user:{type:'admin'},studentId:'a',seasonId:'2027',record:initial,expectedRevision:0,store};
  assert.equal(await saveTeamSkills(opts),1);
  const record=memory.records.get('students/a/skillDevelopment/2027');
  assert.equal(record.revision,1);
  assert.equal(record.goal,'Aprender a explicar o código.');
  assert.equal(record.history,undefined);
  assert.equal(record.levels.autonomy,undefined);
  assert.equal(await saveTeamSkills({...opts,expectedRevision:1,record:{...initial,evidence:'Primeiro teste documentado',levels:{...initial.levels,autonomy:'learning'}}}),2);
  let progressive=memory.records.get('students/a/skillDevelopment/2027');
  assert.equal(progressive.history,undefined);
  assert.equal(progressive.evidence,undefined);
  const events=[...memory.records.entries()].filter(([key])=>key.startsWith('activityLogs/')).map(([,value])=>value);
  assert.equal(events.length,2);
  assert.equal(events[0].skillRevision,1);
  assert.equal(events[1].skillRecord.evidence,'Primeiro teste documentado');
  assert.equal(events[1].skillRecord.levels.autonomy,'learning');
  const unchanged=structuredClone(progressive);
  assert.equal(appendSkillHistory({...progressive,history:Array.from({length:12},(_,n)=>({revision:n-12}))}).length,12);
  assert.deepEqual(progressive,unchanged);
  assert.equal(memory.records.get('students/a').station,undefined);
  await assert.rejects(saveTeamSkills({...opts,user:{type:'student'}}),/Somente o técnico/);
  await assert.rejects(saveTeamSkills(opts),/versão mais recente|registro foi atualizado/i);
  memory.records.set('students/a',{name:'Fictícia',status:'inactive'});
  await assert.rejects(saveTeamSkills({...opts,expectedRevision:1}),/ativo/);
  let result;
  const off=subscribeTeamSkills({db:{},studentId:'a',seasonId:'2027',store:{...store,onSnapshot:(ref,fn)=>{fn({exists:()=>true,data:()=>record});return ()=>{};}},onData:r=>result=r,onError:e=>{throw e;}});
  assert.equal(result.revision,1);assert.equal(result.goal,record.goal);off();
  assert.equal(result.history.length,0);
  const loaded=await new Promise((resolve,reject)=>{
    subscribeTeamSkills({db:{},studentId:'a',seasonId:'2027',includeHistory:true,
      store:{...store,getDoc:async ref=>({data:()=>memory.records.get(ref.path)}),onSnapshot:(ref,fn)=>{fn({exists:()=>true,data:()=>progressive});return ()=>{};}},
      onData:resolve,onError:reject});
  });
  assert.equal(loaded.evidence,'Primeiro teste documentado');
  assert.equal(loaded.levels.autonomy,'learning');
  assert.equal(loaded.history.length,1);
  assert.equal(loaded.history[0].revision,1);
  assert.equal(loaded.history[0].evidence,'');

}
if(process.argv[1]?.endsWith('teamSkills.test.js'))runTeamSkillsTests().then(()=>console.log('ok - teamSkills')).catch(err=>{console.error(err);process.exitCode=1;});
