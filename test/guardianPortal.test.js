import assert from 'node:assert/strict';
import {guardianSourceCounts,emptyGuardianSummary,validateGuardianSummary,validGuardianEmail,guardianPortalLink} from '../src/utils/guardianPortal.js';
import {guardianPortalStore,readGuardianPortal} from '../src/services/guardianPortal.js';
import {blankGuardianWeek,encodeGuardianWeek,decodeGuardianWeek,replaceGuardianWeek,validateGuardianWeeks,guardianWeekList,suggestGuardianWeek,weekMetrics,isCompletedWeek,isPublishableWeek} from '../src/utils/guardianWeekly.js';
import {addCalendarDays} from '../src/utils/seasonManagement.js';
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
 const monday='2027-02-08';
 const week=suggestGuardianWeek({week:monday,studentId:'a',seasonId,attendanceReady:true,assessmentsReady:true,conductReady:true,
 sessions:[{seasonId,date:monday,entries:{a:{status:'present',note:'PRIVATE'},b:{status:'present'}}},{seasonId,date:'2027-02-09',entries:{a:{status:'late'}}},{seasonId,date:'2027-02-10',entries:{a:{status:'present'}}},{seasonId,date:'2027-02-11',entries:{a:{status:'excused'}}},{seasonId,date:'2027-02-12',entries:{a:{status:'absent'}}},{seasonId:'other',date:'2027-02-13',entries:{a:{status:'present'}}}],
 records:[{studentId:'a',date:monday,presentation:{delivered:'PRIVATE'},review:{decision:'validated'}},{studentId:'a',date:'2027-02-09',presentation:{delivered:'PRIVATE'}},{studentId:'b',date:'2027-02-10',presentation:{delivered:'PRIVATE'},review:{decision:'validated'}}],
 occurrences:[{date:monday,status:'confirmed',facts:'PRIVATE'}]});
 assert.equal(week.days,'vsmja--');assert.equal(week.conduct,'y');assert.equal(weekMetrics(week).submissionRate,67);assert.equal(weekMetrics(week).validationRate,100);assert.equal(weekMetrics(week).attendanceRate,75);
 assert.equal(weekMetrics(week).awaiting,1);assert.equal(weekMetrics(week).missing,1);
 const failedSource=suggestGuardianWeek({week:monday,studentId:'a',seasonId,sessions:[{seasonId,date:monday,presentIds:['a']}],attendanceReady:true});
 assert.equal(failedSource.days,'p------');assert.equal(weekMetrics(failedSource).submissionRate,null);assert.equal(failedSource.conduct,'u');
 assert.equal(isPublishableWeek(monday,'2027-02-09','2027-02-08'),true);
 assert.equal(isPublishableWeek('2027-02-15','2027-02-09','2027-02-08'),false);
 const partial=suggestGuardianWeek({week:monday,today:'2027-02-09',todaySubmissionClosed:false,studentId:'a',seasonId,attendanceReady:true,assessmentsReady:true,conductReady:true,
  sessions:[{seasonId,date:monday,presentIds:['a']},{seasonId,date:'2027-02-09',presentIds:['a']},{seasonId,date:'2027-02-10',presentIds:['a']}],
  records:[{studentId:'a',date:monday,presentation:{},review:{decision:'validated'}}],occurrences:[{date:'2027-02-10',status:'confirmed'}]});
 assert.equal(partial.days,'vp-----');assert.equal(partial.conduct,'n');assert.equal(weekMetrics(partial).submissionRate,100);assert.equal(weekMetrics(partial).missing,0);
 const packed=encodeGuardianWeek({...week,tasksDone:2,tasksTotal:3});
 assert.equal(packed,'2027-02-08|2|3|vsmja--|y');assert.ok(!packed.includes('PRIVATE'));
 assert.deepEqual(decodeGuardianWeek(packed),{...week,tasksDone:2,tasksTotal:3});
 assert.equal(isCompletedWeek(monday,'2027-02-15'),true);assert.equal(isCompletedWeek(monday,'2027-02-13'),false);
 assert.throws(()=>decodeGuardianWeek('2027-02-08|3|2|vsmja--|y'));
 assert.throws(()=>decodeGuardianWeek('2027-02-08|2|3|PRIVATE|y'));
 assert.throws(()=>validateGuardianWeeks([packed,packed]));
 assert.equal(guardianWeekList(replaceGuardianWeek([packed],{...week,tasksDone:3,tasksTotal:3})).length,1);
 const fullYear=Array.from({length:52},(_,i)=>encodeGuardianWeek(blankGuardianWeek(addCalendarDays('2027-01-04',7*i))));
 assert.equal(validateGuardianWeeks(fullYear).length,52);assert.throws(()=>validateGuardianWeeks([...fullYear,packed]));
 assert.equal(validateGuardianSummary({...base,weeks:[packed]}).weeks,packed+';');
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
