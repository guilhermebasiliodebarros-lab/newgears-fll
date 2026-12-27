import assert from 'node:assert/strict';
import { buildRadarSource, radarRows, splitRadarEvidence, setRadarReference, radarRef } from '../src/utils/rubricRadar.js';
import { newCompetitionPlan, validateCompetitionPlan } from '../src/utils/competition.js';

export function runRubricRadarTests(){
const seasonId='2027';
const raw={id:'student-private-id',path:'students/secret-name/logbook/student-private-id',seasonId,text:'Private content that must stay private',date:'2027-01-02'};
const source=buildRadarSource('diary',raw,seasonId);
const robot=buildRadarSource('robot',{id:'atlas',seasonId,name:'Atlas',version:'V1',testResult:'4/5',image:'data:image/jpeg;base64,AQ=='},seasonId);
assert.equal(buildRadarSource('diary',{...raw,seasonId:'2026'},seasonId),null);
assert.equal(buildRadarSource('robot',{id:'empty',seasonId},seasonId),null);
assert.equal(buildRadarSource('task',{id:'todo',seasonId,status:'todo',evidence:'abc'},seasonId),null);
assert.equal(buildRadarSource('task',{id:'done',seasonId,status:'done'},seasonId),null);
assert.equal(buildRadarSource('document',{id:'withdrawn',seasonId,status:'withdrawn',fileName:'x.pdf'},seasonId),null);
assert.equal(buildRadarSource('decision',{id:'pending',seasonId,decision:'Mudar a garra',result:'',evidence:''},seasonId),null);
assert.equal(buildRadarSource('decision',{id:'finished',seasonId,decision:'Mudar a garra',result:'Estabilidade melhor',evidence:'Foto no registro'},seasonId).kind,'decision');
assert.equal(robot.flags.join(', '),'Foto salva, Resultado registrado');
let evidence=setRadarReference('Relato existente',source.ref,true);
assert.equal(evidence,setRadarReference(evidence,source.ref,true),'link is idempotent');
assert.ok(!evidence.includes('Private content')&&!evidence.includes('secret-name')&&!evidence.includes('student-private-id'));
assert.deepEqual(splitRadarEvidence(evidence),{notes:'Relato existente',references:[source.ref]});
const input=[{id:'a',evidence,status:'doing'},{id:'b',evidence:'',status:'todo'},{id:'c',evidence:'Descrição manual',status:'done'},{id:'d',evidence:radarRef('robot','unknown'),status:'doing'}];
assert.deepEqual(radarRows(input,[source],{technical:true,loaded:true}).map(row=>row.status),['linked','empty','manual','missing']);
assert.deepEqual(radarRows(input,[source],{technical:true,loaded:true,unavailable:['robot']}).map(row=>row.status),['linked','empty','manual','unconfirmed']);
assert.deepEqual(radarRows(input,[],{technical:false,loaded:true}).map(row=>row.status),['saved','empty','manual','saved']);
assert.equal(setRadarReference(evidence,source.ref,false),'Relato existente');
assert.throws(()=>setRadarReference('x'.repeat(1200),source.ref,true),/Limite/);
assert.throws(()=>setRadarReference('','invalid',true),/inválida/);
const plan=newCompetitionPlan();
plan.criteria[0].evidence=evidence; plan.criteria[0].status='doing';
assert.equal(validateCompetitionPlan(plan).criteria[0].evidence,evidence);
assert.equal(validateCompetitionPlan(plan).criteria[0].status,'doing');
}
if(process.argv[1]?.endsWith('rubricRadar.test.js')){runRubricRadarTests();console.log('OK rubric radar: seasonal data, privacy, verified/missing/manual, valid plan');}
