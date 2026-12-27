import assert from 'node:assert/strict';
import { seasonRhythm } from '../src/utils/seasonRhythm.js';
const task=(id,tag,status,rest={})=>({id,tag,status,...rest});
export function runSeasonRhythmTests(){
const today='2027-08-01';
const model=seasonRhythm([
 task('one','programacao','done',{evidence:'10 testes repetidos'}),
 task('two','apresentacao','done',{evidenceUrl:'https://example.com/private-test'}),
 task('three','engenharia','doing',{dueDate:'2027-07-30',block:{reason:'peças'}}),
 task('four','inovacao','done',{evidence:' '}),
 task('five','gestao','todo',{dueDate:today,participants:[{id:'a',name:'Aluno fictício'}]}),
 task('six','outro','review',{evidence:'Teste cinco vezes'}),
 ],{today});
assert.equal(model.complete,2);assert.equal(model.missing,1);assert.equal(model.overdue,1);assert.equal(model.blocked,1);
assert.equal(model.fronts.find(f=>f.id==='programacao').tone,'success');assert.equal(model.fronts.find(f=>f.id==='engenharia').tone,'danger');
assert.equal(model.fronts.find(f=>f.id==='geral').review.length,1);
assert.ok(seasonRhythm([],{today}).fronts.every(f=>f.tone==='neutral'&&f.percentage===null));
}
if(process.argv[1]?.endsWith('seasonRhythm.test.js')){runSeasonRhythmTests();console.log('season rhythm tests passed');}
