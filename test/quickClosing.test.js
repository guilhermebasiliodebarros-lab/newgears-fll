import assert from 'node:assert/strict';
import {parseClosingEvidence,quickClosingPayload,closureEvidenceMax} from '../src/utils/quickClosing.js';
import {dailyContent} from '../src/utils/seasonManagement.js';
export function runQuickClosingTests(){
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
