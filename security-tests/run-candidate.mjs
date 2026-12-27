import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING || '.', 'package.json'));
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, runTransaction } = require('firebase/firestore');
if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Somente emulador.');
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const env=await initializeTestEnvironment({projectId:'demo-newgears-security',firestore:{host,port:Number(port),rules:fs.readFileSync('firestore.candidate.rules','utf8')}});
try {
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();
  for (const [uid,role,id] of [['coach','admin',''],['a','student','a'],['b','student','b'],['off','student','off']]){
   const m={email:uid+'@example.invalid',active:true,role,studentId:id};
   await setDoc(doc(db,'securityVerifiedMembers',uid),m);
   await setDoc(doc(db,'weeklyReportMembers',uid),m);
   if(id) await setDoc(doc(db,'students',id),{name:id,status:id==='off'?'inactive':'active',xp:0});
  }
 });
 const db=uid=>env.authenticatedContext(uid,{email:uid+'@example.invalid',email_verified:true}).firestore();
 const coach=db('coach'), a=db('a'), b=db('b'), off=db('off'), guest=env.unauthenticatedContext().firestore();
 const task={text:'Teste',seasonId:'fake',status:'todo',createdById:'a',author:'a',createdBy:'a',participants:[{id:'a',name:'a'}],gearReward:0};
 await assertSucceeds(setDoc(doc(a,'tasks','mine'),task));
 await assertFails(setDoc(doc(b,'tasks','forged'),task));
 await assertFails(setDoc(doc(a,'tasks','coins'),{...task,gearReward:20}));
 await assertFails(setDoc(doc(off,'tasks','inactive'),{...task,createdById:'off'}));
 await assertFails(getDoc(doc(guest,'tasks','mine')));
 await assertSucceeds(getDocs(collection(a,'tasks')));
 await assertFails(updateDoc(doc(b,'tasks','mine'),{status:'doing'}));
 const h1={from:'todo',to:'doing',actor:'a',actorId:'a',date:'2026-12-27T00:00:00Z',feedback:''};
 await assertFails(updateDoc(doc(a,'tasks','mine'),{status:'doing',completedAt:null,history:[{...h1,actorId:'b'}]}));
 await assertSucceeds(updateDoc(doc(a,'tasks','mine'),{status:'doing',completedAt:null,history:[h1]}));
 await assertFails(updateDoc(doc(a,'tasks','mine'),{status:'done'}));
 const h2={...h1,from:'doing',to:'review'};
 await assertFails(updateDoc(doc(a,'tasks','mine'),{status:'review',evidence:'teste concluído',history:[h2]}));
 await assertSucceeds(updateDoc(doc(a,'tasks','mine'),{status:'review',evidence:'teste concluído',history:[h1,h2]}));
 await assertSucceeds(updateDoc(doc(coach,'tasks','mine'),{status:'done'}));
 await assertFails(updateDoc(doc(a,'students','a'),{xp:99999}));
 await assertFails(getDoc(doc(a,'students','b')));
 await assertFails(getDocs(collection(a,'students')));
 await assertSucceeds(updateDoc(doc(coach,'students','a'),{xp:2}));
 await assertFails(updateDoc(doc(coach,'students','a'),{password:'fake'}));
 await assertFails(updateDoc(doc(a,'securityVerifiedMembers','a'),{role:'admin'}));
 const entry={seasonId:'fake',studentId:'a',studentName:'a',text:'Diário fictício',linkedTaskIds:[],weekId:1,weekName:'Semana 1',date:'2026-12-27T00:00:00Z',tags:[],wordCount:2};
 await assertSucceeds(setDoc(doc(a,'students','a','logbook','one'),entry));
 await assertFails(setDoc(doc(b,'students','a','logbook','fake'),entry));
 await assertFails(getDoc(doc(b,'students','a','logbook','one')));
 await assertSucceeds(getDoc(doc(coach,'students','a','logbook','one')));
 await assertFails(deleteDoc(doc(a,'students','a')));
 const evt={seasonId:'fake',title:'Treino',date:'2027-01-01',time:'10:00',type:'treino',location:'Escola',description:'teste',author:'Técnico'};
 await assertSucceeds(setDoc(doc(coach,'events','one'),evt));
 await assertSucceeds(getDoc(doc(a,'events','one')));
 await assertFails(setDoc(doc(a,'events','fake'),evt));
 await assertFails(setDoc(doc(coach,'events','bad'),{...evt,secret:'value'}));
 const display={published:true,projectTitle:'Projeto fictício',projectDescription:'Texto',projectImpact:'Impacto',tournamentName:'Teste',tournamentTarget:'',innovationUrl:'https://example.invalid',socialUrl:'',socialLabel:'Redes'};
 await assertSucceeds(setDoc(doc(coach,'publicTeamDisplay','current'),display));
 await assertSucceeds(getDoc(doc(guest,'publicTeamDisplay','current')));
 await assertFails(getDocs(collection(guest,'publicTeamDisplay')));
 await assertFails(updateDoc(doc(guest,'publicTeamDisplay','current'),{projectTitle:'fake'}));
 await assertFails(setDoc(doc(coach,'publicTeamDisplay','current'),{...display,students:['A']}));
 await assertSucceeds(updateDoc(doc(coach,'publicTeamDisplay','current'),{published:false}));
 await assertFails(getDoc(doc(guest,'publicTeamDisplay','current')));
 // Core management uses an explicit set of paths and never grants ACL/server writes.
 const outsider=env.authenticatedContext('outsider',{email:'outsider@example.invalid',email_verified:true}).firestore();
 const unverifiedCoach=env.authenticatedContext('coach',{email:'coach@example.invalid',email_verified:false}).firestore();
 for(const col of ['attendanceSessions','rotationApplications','teamSeasons','robotVersions','project','finalSprintAssignments','attachments','rounds','strategies']){
  const data={seasonId:'fake',name:'Fake test'};
  await assertSucceeds(setDoc(doc(coach,col,'test'),data));
  await assertSucceeds(getDoc(doc(coach,col,'test')));
  await assertFails(setDoc(doc(a,col,'unauthorized'),data));
  await assertFails(setDoc(doc(outsider,col,'unauthorized'),data));
  await assertFails(setDoc(doc(unverifiedCoach,col,'unauthorized'),data));
  await assertFails(getDoc(doc(guest,col,'test')));
 }
 for(const col of ['securityVerifiedMembers','weeklyReportMembers','weeklyReportEmailJobs','weeklyReportCleanup','coachObservations','seasonManagement','automaticReminderJobs','giroAiUsage','arbitraryCollection']){
  await assertFails(setDoc(doc(coach,col,'forged'),{data:'fake'}));
  await assertFails(setDoc(doc(a,col,'forged'),{data:'fake'}));
 }
 await assertSucceeds(setDoc(doc(coach,'settings','workspace_season'),{activeSeasonId:'fake'}));
 await assertFails(setDoc(doc(a,'settings','workspace_season'),{activeSeasonId:'forged'}));
 await assertFails(setDoc(doc(coach,'settings','automatic_reminders'),{enabled:true}));
 await assertSucceeds(setDoc(doc(coach,'settings','admin_profile'),{name:'Fake coach'}));
 await assertFails(updateDoc(doc(coach,'settings','admin_profile'),{password:'test'}));
 await assertFails(getDoc(doc(a,'settings','admin_profile')));
 await assertSucceeds(setDoc(doc(coach,'xpRecords','test'),{studentId:'a',amount:10,seasonId:'fake'}));
 await assertFails(setDoc(doc(a,'xpRecords','forged'),{studentId:'a',amount:1000,seasonId:'fake'}));
 await assertFails(updateDoc(doc(coach,'xpRecords','test'),{amount:999}));
 await assertSucceeds(updateDoc(doc(coach,'xpRecords','test'),{undoneAt:'fake'}));
 await assertSucceeds(setDoc(doc(coach,'teamSeasons','test','students','a'),{name:'Fake student'}));
 await assertFails(getDoc(doc(a,'teamSeasons','test','students','a')));
 await assertFails(getDoc(doc(guest,'teamSeasons','test','students','a')));
 // Exercise the application's original transaction code against candidate rules.
 const {grantStudentGears}=await import('../src/services/gearGrants.js');
 const grant={studentId:'a',coins:12,reason:'Fake grant',grantId:'fakeGrant',seasonId:'fake',store:{doc,runTransaction},user:{type:'admin',uid:'coach',name:'Fake coach'}};
 await assertSucceeds(grantStudentGears({...grant,db:coach}));
 await assertSucceeds(grantStudentGears({...grant,db:coach}));
 const wallet=await getDoc(doc(coach,'studentGearProfiles','a'));
 if(wallet.data().balance!==52) throw Error('Unexpected fake wallet balance');
 await assertFails(grantStudentGears({...grant,db:a,grantId:'forgedGrant'}));
 await assertFails(updateDoc(doc(a,'studentGearProfiles','a'),{balance:9999}));
 await assertFails(getDoc(doc(b,'studentGearProfiles','a')));
 await assertFails(getDoc(doc(guest,'studentGearProfiles','a')));
 await assertSucceeds(deleteDoc(doc(coach,'tasks','mine')));
 console.log('PASS candidate: core management, private access, tasks, profile, logbook, events and unauthorized access');
} finally {await env.cleanup();}
