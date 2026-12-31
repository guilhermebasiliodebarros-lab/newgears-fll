import assert from 'node:assert/strict';
import { buildSeasonPreparation, preparationTaskStatus } from '../src/utils/seasonPreparation.js';
import { newCompetitionPlan } from '../src/utils/competition.js';

export function runSeasonPreparationTests() {
  const seasonId = 'new-season';
  const today = '2027-03-17';
  const plan = newCompetitionPlan({ generalSeason: true });
  plan.event.date = '2027-04-01';
  const task = (id, fields = {}) => ({ id, seasonId, text: id, status: 'todo', ...fields });
  const done = (id, completedAt) => task(id, { status: 'done', completedAt, evidence: 'Registro verificável', dueDate: completedAt.slice(0,10) });
  const rows = [
    done('week-1', '2027-02-16T12:00:00Z'),
    done('week-2', '2027-02-22T12:00:00Z'),
    done('week-3', '2027-03-02T12:00:00Z'),
    done('week-4', '2027-03-13T12:00:00Z'),
    done('today', '2027-03-17T12:00:00Z'),
    task('overdue', {dueDate:'2027-03-16'}),
    task('missing', {status:'done', dueDate:'2027-03-10', completedAt:'2027-03-10T12:00:00Z'}),
    task('review', {status:'review',dueDate:'2027-03-18',evidence:'Teste com foto'}),
    task('blocked', {status:'doing', dueDate:'2027-03-26',block:{reason:'Teste'}}),
    task('without-date'),
    task('after-event',{dueDate:'2027-04-02'}),
    task('foreign',{seasonId:'old-season', dueDate:'2027-03-17'}),
    task('overdue',{dueDate:'2027-03-16'}),
  ];
  const before = structuredClone(rows);
  const base = {tasks:rows,tasksReady:true,technical:true,plan,seasonId,today};
  const result = buildSeasonPreparation(base);
  assert.deepEqual(rows,before);
  assert.equal(result.summary.count,11,'other seasons and duplicates excluded');
  assert.equal(result.summary.done,5);
  assert.equal(result.summary.overdue,2,'done without evidence is not counted as complete');
  assert.equal(result.summary.doneWithoutEvidence,1);
  assert.equal(result.summary.missingEvidence,5);
  assert.equal(result.summary.review,1);
  assert.equal(result.summary.blocked,1);
  assert.equal(result.currentWeek,'2027-03-15');
  assert.equal(result.weeks.find(w=>w.current).count,3);
  assert.equal(result.weeks.find(w=>w.eventWeek).start,'2027-03-29');
  assert.equal(result.withoutDate[0].id,'without-date');
  assert.equal(result.afterEvent,1);
  assert.equal(result.forecast.recentCompleted,4,'exclude partial current week and unfinished records');
  assert.equal(result.forecast.status,'estimated');
  assert.equal(result.forecast.days,42);
  assert.equal(result.forecast.date,'2027-04-28');
  assert.equal(result.forecast.afterEvent,true);
  assert.equal(preparationTaskStatus(rows[6],today).label,'Concluída, falta evidência');
  assert.equal(preparationTaskStatus(rows[5],today).tone,'danger');

  const unknown = buildSeasonPreparation({...base,tasksReady:false});
  assert.equal(unknown.summary,null);
  assert.equal(unknown.forecast,null);
  assert.equal(unknown.afterEvent,null);
  assert.ok(unknown.weeks.every(w=>w.tasks.length===0),'unconfirmed records never appear to coach');
  const empty = buildSeasonPreparation({...base,tasks:[],plan:newCompetitionPlan({ generalSeason:true })});
  assert.equal(empty.forecast.status,'empty');
  assert.equal(empty.eventDate,'');
  assert.equal(empty.weeks.length,1);
  assert.equal(empty.summary.percent,null);

  const insufficient = buildSeasonPreparation({...base,tasks:[done('a','2027-03-12T12:00:00Z'),done('b','2027-03-12T12:00:00Z'),done('c','2027-03-13T12:00:00Z'),task('pending')]});
  assert.equal(insufficient.forecast.status,'insufficient','a burst of completions cannot establish a trend');
  assert.equal(insufficient.forecast.date,'');
  const allComplete = buildSeasonPreparation({...base,tasks:rows.slice(0,5)});
  assert.equal(allComplete.forecast.status,'complete');
  assert.equal(allComplete.forecast.date,'');
  const student = buildSeasonPreparation({...base,technical:false,tasksReady:false,user:{type:'student',uid:'uid1',studentId:'ana'},tasks:[task('mine',{assigneeId:'ana',dueDate:today}),task('created',{createdById:'uid1',dueDate:today}),task('participant',{participants:[{id:'ana'}],dueDate:today}),task('private',{assigneeId:'other',dueDate:today})]});
  assert.deepEqual(student.weeks.find(w=>w.current).tasks.map(row=>row.id),['created','mine','participant']);
  assert.equal(student.forecast,null,'students never see a team completion estimate');
  const invalidDue = buildSeasonPreparation({...base,tasks:[task('invalid',{dueDate:'2027-02-30'})]});
  assert.equal(invalidDue.withoutDate.length,1);
  const long = buildSeasonPreparation({...base,plan:{...plan,event:{...plan.event,date:'2037-01-01'}},tasks:[task('far',{dueDate:'2040-01-01'})]});
  assert.ok(long.weeks.length<56,'sparse very distant dates cannot generate unbounded week lists');
  assert.ok(long.weeks.some(w=>w.tasks.some(row=>row.id==='far')));
}
