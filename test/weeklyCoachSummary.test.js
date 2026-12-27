import assert from 'node:assert/strict';
import { coachWeek, buildWeeklyCoachSummary, weeklyCoachText } from '../src/utils/weeklyCoachSummary.js';
export async function runWeeklyCoachSummaryTests(){
  // Friday 5 March 2027, local UTC-03 calendar boundary.
  const today='2027-03-05', seasonId='cycle';
  const row=(id,details)=>({id,seasonId,...details});
  const tasks=[
    row('a',{status:'done',completedAt:'2027-03-02T12:00:00Z',evidence:'Fake evidence',tag:'engenharia',text:'PRIVATE NAME'}),
    row('b',{status:'done',completedAt:'2027-03-06T01:00:00Z',tag:'programacao'}),
    row('prior',{status:'done',completedAt:'2027-03-01T01:00:00Z'}),
    row('bad',{status:'done',completedAt:'invalid'}),
    row('future',{status:'done',completedAt:'2027-03-07T12:00:00Z'}),
    row('review',{status:'review',submittedAt:'2027-03-05',dueDate:'2027-03-04'}),
    row('block',{status:'doing',block:{reason:'PRIVATE BLOCK',resolvedAt:null},dueDate:'2027-03-09'}),
    row('unplanned',{status:'todo',dueDate:''}),
    row('false-block',{status:'todo',block:{resolvedAt:'2027-03-04'},dueDate:'2027-03-06'}),
    row('other-season',{seasonId:'old',status:'done',completedAt:'2027-03-05'}),
    {id:'unscoped',status:'done',completedAt:'2027-03-05'},
  ];
  const diary=[row('diary',{studentId:'a',date:'2027-03-01',text:'PRIVATE DIARY'}),row('diary',{studentId:'b',date:'2027-03-05'}),row('wrong',{seasonId:'old',studentId:'a',date:'2027-03-01'}),row('miss',{date:''})];
  const reports=[row('active',{createdAt:'2027-03-02',studentName:'PRIVATE STUDENT',status:'active'}),row('withdrawn',{createdAt:'2027-03-04',status:'withdrawn'}),row('past',{createdAt:'2027-02-26',updatedAt:'2027-03-04'})];
  assert.deepEqual(coachWeek(today),{start:'2027-03-01',end:'2027-03-07',through:'2027-03-05',nextStart:'2027-03-08',nextEnd:'2027-03-14'});
  const args={seasonId,today,tasks,tasksReady:true,diary,diaryReady:true,reports,reportsReady:true};
  const report=buildWeeklyCoachSummary(args);
  assert.deepEqual(report.advances,{completed:2,evidence:1,submitted:1,categories:[{title:'Robô e construção',count:1},{title:'Programação',count:1}],missingDate:1});
  assert.deepEqual(report.diaries,{count:2,missingDate:1});
  assert.deepEqual(report.publications,{count:1,missingDate:0});
  assert.deepEqual(report.planning,{open:4,blocked:1,review:1,overdue:1,upcoming:1,undated:1});
  const copy=weeklyCoachText(report);
  assert.match(copy,/semana em andamento/);
  assert.match(copy,/02\/03|01\/03/);
  assert.doesNotMatch(copy,/PRIVATE|Fake evidence/);
  const previous=buildWeeklyCoachSummary({...args,previous:true});
  assert.equal(previous.advances.completed,1);
  assert.equal(previous.diaries.count,0);
  assert.equal(previous.publications.count,1);
  assert.deepEqual(previous.planning,report.planning,'prior period never misrepresents current issues as historical');
  const unavailable=buildWeeklyCoachSummary({...args,tasksReady:false,diaryReady:false,reportsReady:false});
  assert.equal(unavailable.advances,null);assert.equal(unavailable.diaries,null);assert.equal(unavailable.publications,null);assert.equal(unavailable.planning,null);
  assert.match(weeklyCoachText(unavailable),/Dados não confirmados/);
  assert.equal(buildWeeklyCoachSummary({...args,tasks:[],diary:[],reports:[]}).advances.completed,0);
  assert.throws(()=>coachWeek('invalid'));
}
if(process.argv[1]?.endsWith('weeklyCoachSummary.test.js'))runWeeklyCoachSummaryTests().then(()=>console.log('ok - weeklyCoachSummary')).catch(err=>{console.error(err);process.exitCode=1;});
