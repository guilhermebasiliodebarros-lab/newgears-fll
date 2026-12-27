import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,setDoc,updateDoc,deleteDoc,getDocs,getDocFromServer,getDocsFromServer,query,where,limit,runTransaction}=require('firebase/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Emulador somente.');
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const env=await initializeTestEnvironment({projectId:'demo-newgears-security',firestore:{host,port:Number(port),rules:fs.readFileSync(process.env.NEWGEARS_TEST_RULES || 'firestore.coach-management.rules','utf8')}});
const adapter={doc,collection,getDocFromServer,getDocsFromServer,query,where,limit,runTransaction};
const seasonId='fake-cycle',root='seasonManagement/'+seasonId, date='2027-02-17';
const getAccount=(uid,verified=true)=>({uid,email:uid+'@example.invalid',emailVerified:verified});
const {createKeylessCoachManagement}=await import('../src/services/keylessManagement.js');
try{
 await env.clearFirestore();
 const seeds=async context=>{
   const db=context.firestore();
   for(const [uid,role,id] of [['coach','admin',''],['a','student','a'],['b','student','b']]){
    const m={email:uid+'@example.invalid',name:'Fake '+uid,active:true,role,studentId:id};
    await setDoc(doc(db,'securityVerifiedMembers',uid),m);
    await setDoc(doc(db,'weeklyReportMembers',uid),m);
    if(id)await setDoc(doc(db,'students',id),{name:'Fake '+id,xp:0,status:'active'});
   }
   await setDoc(doc(db,'students','reserve'),{name:'Fake reserve',xp:0,status:'inactive'});
   await setDoc(doc(db,'weeklyReportMembers','forged'),{email:'forged@example.invalid',active:true,role:'admin',studentId:'',name:'Fake'});
   await setDoc(doc(db,'settings','workspace_season'),{activeSeasonId:seasonId,managementProfile:{version:1,seasonId,startDate:'2027-02-01'},planningConfig:{participantIds:['a','b'],captainIds:[],traineeIds:[],trainingDays:[1,3]}});
   await setDoc(doc(db,root+'/days/'+date+'__a'),{date,studentId:'a',studentName:'Fake a',help:{message:'Fake question',at:'2027-02-17T13:00:00Z'}});
   await setDoc(doc(db,root+'/trainingAssessments/'+date+'__a'),{date,studentId:'a',studentName:'Fake a',evidence:{},presentation:{id:'fake',delivered:'Fake',learned:'Fake',next:'Fake',at:'2027-02-17T14:05:00Z'}});
   await setDoc(doc(db,root+'/trainingAssessments/'+date+'__a/photos/first'),{photo:'Fake photo'});
   await setDoc(doc(db,'teamSeasons/old'),{status:'archived',managementProfile:{version:1,seasonId:'old',startDate:'2026-02-01'}});
   await setDoc(doc(db,'seasonManagement/old/members/a'),{email:'fake-archive@example.invalid',occurrences:[],cases:[]});
   await setDoc(doc(db,'seasonManagement/old'),{emailEnabled:false});
   await setDoc(doc(db,'xpRecords/private-test'),{studentId:'a',seasonId,amount:-1,notifyStudent:false,reason:'Fake private reason'});
   await setDoc(doc(db,root+'/mail/fake'),{status:'queued',recipient:'fake@example.invalid'});
 };
 await env.withSecurityRulesDisabled(seeds);
 const authenticated=(uid,verified=true)=>env.authenticatedContext(uid,{email:uid+'@example.invalid',email_verified:verified}).firestore();
 const coach=authenticated('coach'),a=authenticated('a'),b=authenticated('b'),forged=authenticated('forged'),unverified=authenticated('coach',false),guest=env.unauthenticatedContext().firestore();
 const make=(db,uid='coach',verified=true,season=seasonId)=>createKeylessCoachManagement({db,getAccount:()=>getAccount(uid,verified),seasonId:season,store:adapter,now:()=>new Date(date+'T14:15:00Z')});
 const client=make(coach);
 assert.deepEqual(await client.read({section:'summary'}),{members:[]});
 assert.equal((await client.read({section:'directory'})).directory,undefined);
 const config=await client.write({action:'save-contacts',coachEmail:'coach@example.invalid',managementEmails:['office@example.invalid'],emailEnabled:false});
 assert.equal(config.directory.contacts.coachEmail,'coach@example.invalid');
 assert.equal(config.directory.mailReady,false);
 await assert.rejects(client.write({action:'save-contacts',coachEmail:'coach@example.invalid',managementEmails:['office@example.invalid'],emailEnabled:true}),/serviço de envio/);
 await client.write({action:'reserve',studentId:'reserve',note:'Fake preparation',ready:true});
 await client.write({action:'student-email',studentId:'a',email:'student@example.invalid'});
 const incident=id=>({action:'record',id,studentId:'a',date,time:'08:20',facts:'Ocorrência de teste '+id,rule:'distraction',status:'pending'});
 for(const id of ['one','two','three']){
  await client.write(incident(id));
  await client.write({action:'confirm',studentId:'a',id,followUp:'Orientação de teste'});
 }
 const conduct=await client.read({section:'conduct',studentId:'a'});
 assert.equal(conduct.member.occurrences.length,3);
 assert.equal(conduct.member.cases[0].status,'open');
 assert.equal((await client.read({section:'summary'})).members[0].count,3);
 await assert.rejects(client.write({action:'resolve',studentId:'a',id:'three',decision:'removed',reason:'Motivo de teste',heardStudent:false,reviewedBySchool:true}),/Confirme/);
 await client.write({action:'resolve',studentId:'a',id:'three',decision:'removed',reason:'Motivo de teste fictício',replacementId:'reserve',heardStudent:true,reviewedBySchool:true});
 assert.equal((await getDoc(doc(coach,'students','a'))).data().status,'inactive');
 assert.equal((await getDoc(doc(coach,'students','reserve'))).data().status,'active');
 await client.write({action:'answer-help',studentId:'a',date,response:'Orientação de teste'});
 assert.equal((await client.read({section:'daily',date})).records[0].help.response,'Orientação de teste');
 await client.write({action:'training-presented',studentId:'a',date});
 assert.ok((await getDoc(doc(coach,root+'/trainingAssessments/'+date+'__a'))).data().presentedAt);
 assert.equal((await client.read({section:'training-photo',date,studentId:'a',block:'first'})).photo,'Fake photo');
 assert.equal((await client.read({section:'mail',studentId:'a',id:'three'})).mail.status,'unconfigured');
 await assert.rejects(client.write({action:'mail',studentId:'a',id:'three'}),/não foi configurado/);
 const historical=make(coach,'coach',true,'old');
 assert.equal((await historical.read({section:'conduct',studentId:'a'})).member.email,'fake-archive@example.invalid');
 await assert.rejects(historical.write({action:'student-email',studentId:'a',email:'other@example.invalid'}));
 // Raw XP history is coach-only, even before any future student is enrolled.
 await assertSucceeds(getDoc(doc(coach,'xpRecords/private-test')));
 for(const db of [a,b,forged,unverified,guest]){
   await assertFails(getDoc(doc(db,'xpRecords/private-test')));
   for(const p of [root,root+'/members/a',root+'/days/'+date+'__a',root+'/trainingAssessments/'+date+'__a',root+'/trainingAssessments/'+date+'__a/photos/first',root+'/mail/fake','seasonManagement/old/members/a']){
    await assertFails(getDoc(doc(db,p)));
    await assertFails(setDoc(doc(db,p),{email:'fake@example.invalid',occurrences:[],cases:[]}));
   }
   await assertFails(getDocs(collection(db,root+'/members')));
 }
 for(const p of [root+'/mail/fake','securityVerifiedMembers/coach','unrelated/private']){
   await assertFails(setDoc(doc(coach,p),{active:true}));
 }
 await assertFails(setDoc(doc(coach,root+'/members/b'),{email:'b@example.invalid',occurrences:[],cases:[],extra:'private'}));
 await assertFails(deleteDoc(doc(coach,root+'/members/a')));
 await assertFails(setDoc(doc(coach,'seasonManagement/old/members/a'),{email:'edit@example.invalid',occurrences:[],cases:[]}));
 await assertFails(updateDoc(doc(coach,root+'/days/'+date+'__a'),{help:{message:'forged',at:'2027-02-17T13:00:00Z',response:'Fake',answeredAt:'Fake'}}));
 await assertFails(setDoc(doc(coach,root+'/trainingAssessments/'+date+'__a/photos/first'),{photo:'invalid'}));
 console.log('PASS keyless coach management: private record/confirmation/review, reserve transition, training, help, archived read-only, verified-role boundaries, no mail/network.');
} finally {await env.cleanup();}
