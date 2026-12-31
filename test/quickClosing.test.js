import assert from 'node:assert/strict';
import {parseClosingEvidence,quickClosingPayload,closureEvidenceMax} from '../src/utils/quickClosing.js';
import {trainingDraftKey,saveTrainingDraft,readTrainingDraft,removeTrainingDraft} from '../src/utils/trainingDrafts.js';
import {dailyContent} from '../src/utils/seasonManagement.js';
export function runQuickClosingTests(){
 const values=new Map();const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
 const scope={owner:'student:uid:1',season:'2027',day:'2027-02-01'};
 const key=trainingDraftKey(scope,'evidence-start');
 assert.equal(saveTrainingDraft(storage,key,'evidence-start','request',{activity:'practical',text:'Teste real',photo:'base64',source:'Manual',filename:'secret-photo.jpg',help:'private'},100),true);
 assert.deepEqual(readTrainingDraft(storage,key,'evidence-start',101),{id:'request',fields:{activity:'practical',text:'Teste real',source:'Manual'}});
 for(const other of [{owner:'student:uid:2'},{season:'2026'},{day:'2027-02-02'}])assert.equal(readTrainingDraft(storage,trainingDraftKey({...scope,...other},'evidence-start'),'evidence-start',101),null);
 assert.equal(saveTrainingDraft(null,key,'evidence-start','request',{}),false);
 assert.equal(saveTrainingDraft(storage,null,'closing','request',{}),false);
 removeTrainingDraft(storage,key);assert.equal(readTrainingDraft(storage,key,'evidence-start',101),null);
 saveTrainingDraft(storage,key,'evidence-start','request',{text:'x'},100);assert.equal(readTrainingDraft(storage,key,'evidence-start',100+49*3600*1000),null);

 const form=(status,evidence)=>new URLSearchParams({delivered:'Testei garra V2',next:'Repetir teste',evidenceStatus:status,evidence});
 const pending=quickClosingPayload(form('pending','Falta foto da V2'));
 assert.equal(pending.action,'closing');
 assert.deepEqual(dailyContent('closing',pending),{delivered:'Testei garra V2',learned:'Evidência pendente: Falta foto da V2',next:'Repetir teste'});
 assert.equal(parseClosingEvidence(pending.learned).status,'pending');
 const ready=quickClosingPayload(form('recorded','Foto do Diário do treino'));
 assert.equal(parseClosingEvidence(ready.learned).text,'Foto do Diário do treino');
 assert.throws(()=>quickClosingPayload(form('','Teste')),/Escolha/);
 assert.throws(()=>quickClosingPayload(form('recorded',' ')),/referência|evidência/);
 assert.throws(()=>quickClosingPayload(form('pending','x'.repeat(closureEvidenceMax('pending')+1))),/caracteres/);
 const old={learned:'Aprendi sobre a montagem.'};
 assert.equal(quickClosingPayload(form('legacy',''),old).learned,old.learned);
 const updated=quickClosingPayload(form('recorded','Foto da V2'),old);
 assert.equal(parseClosingEvidence(updated.learned).prior,old.learned);
 const edited=quickClosingPayload(form('pending','Falta repetir o teste'),updated);
 assert.equal(parseClosingEvidence(edited.learned).prior,old.learned);
 assert.throws(()=>quickClosingPayload(form('pending','Foto'),{learned:'x'.repeat(300)}),/aprendizado anterior/);
}
