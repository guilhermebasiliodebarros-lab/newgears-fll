import assert from 'node:assert/strict';
import { selectFocusTask, focusTrainingState } from '../src/utils/trainingFocus.js';

export function runTrainingFocusTests(){
 const student={id:'a',name:'Ana'}, sameName={id:'b',name:'Ana'}, roster=[student,sameName];
 const task=(id,status,extra={})=>({id,status,participants:[{id:'a'}],...extra});
 const tasks=[task('other','doing',{participants:[{id:'b',name:'Ana'}]}),task('legacy','doing',{participants:undefined,author:'Ana'}),task('done','done'),task('blocked','doing',{block:{reason:'aguardar'}}),task('ready','todo'),task('active','doing')];
 assert.equal(selectFocusTask(tasks,student,roster).id,'active');
 assert.equal(selectFocusTask(tasks.slice(0,2),student,roster),null);
 assert.equal(selectFocusTask(tasks,null,roster),null);
 const state=time=>focusTrainingState({time,scheduled:true,confirmed:true,record:{evidence:{first:{id:'photo'}}}});
 assert.equal(state('09:10').block.pause,true);
 assert.equal(state('10:40').block.title,'Organização e envio para avaliação');
 assert.equal(state('11:00').block.title,'Avaliação final do treino');
 assert.equal(state('11:20').ended,true);
 assert.deepEqual(state('10:40').evidence.map(item=>item.state),['confirmed','missed','open']);
 assert.equal(focusTrainingState({time:'10:40',scheduled:true,confirmed:false,record:{evidence:{first:{id:'x'}}}}).evidence[0].state,'unknown');
 assert.equal(focusTrainingState({time:'10:40',scheduled:false,confirmed:true}).block,null);
 assert.equal(focusTrainingState({time:'10:40',scheduled:true,confirmed:true,record:{presentation:{id:'sent'}}}).submitted,true);
}
