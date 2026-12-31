import {publishMemberManual,acknowledgeMemberManual,readManualAcknowledgements} from '../src/services/memberManual.js';
import {defaultManualSections} from '../src/utils/memberManual.js';
import {serverTimestamp} from 'firebase/firestore';
import {saveOfficialCompetitionVersion} from '../src/services/competitionVersion.js';
import {versionReference} from '../src/utils/competitionVersion.js';
import {publishRotationHandoff,withdrawRotationHandoff} from '../src/services/rotationHandoff.js';
import {testGuardianCapability} from './guardian-capability-boundaries.mjs';
import {testGuardianPortalBoundaries} from './guardian-portal-boundaries.mjs';
import fs from 'node:fs';
import {testTeamSkillsBoundaries} from './team-skills-boundaries.mjs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {initializeApp,deleteApp} from 'firebase/app';
import {getAuth,connectAuthEmulator,createUserWithEmailAndPassword,sendEmailVerification,applyActionCode,signOut,signInWithEmailAndPassword} from 'firebase/auth';
import {getFirestore,connectFirestoreEmulator,doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,query,where,runTransaction} from 'firebase/firestore';
import {loadSecuritySession} from '../src/services/securitySession.js';
import {readSecureStudentXp} from '../src/services/secureStudentXp.js';
import {studentTaskQueries} from '../src/services/secureStudentTasks.js';
import {changeTaskStage} from '../src/services/taskWorkflow.js';
import {purchaseGearItem,equipGearItem,refundGearItem,rewardGearContribution} from '../src/services/gearShop.js';
import {adjustStudentXp,undoStudentXp} from '../src/services/studentXp.js';
import {createKeylessStudentManagement} from '../src/services/keylessStudentManagement.js';
import {createKeylessCoachManagement} from '../src/services/keylessManagement.js';
import {teamDay,addCalendarDays} from '../src/utils/seasonManagement.js';
import {trainingTime} from '../src/utils/trainingAssessment.js';
import {syncStudentAgenda} from '../src/services/secureStudentAgenda.js';
import {saveCompetitionWorkspace} from '../src/services/competitionWorkspace.js';
import {newCompetitionPlan} from '../src/utils/competition.js';
import {requestStudentEnrollment,pendingStudentEnrollments,approveStudentEnrollment,activateStudentStage} from '../src/services/studentEnrollment.js';
import {saveFreeReport,getFreeReportFile,withdrawFreeReport,markFreeReportRead,saveFreeReportExemption} from '../src/services/keylessWeeklyReports.js';
import {grantStudentGears} from '../src/services/gearGrants.js';
import {gearProfile} from '../src/utils/gearShop.js';
import {createDraftRecord} from '../src/services/draftRecords.js';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc:seedDoc,setDoc:seedSet}=require('firebase/firestore');
const projectId='demo-newgears-security';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8182'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099') throw Error('Run only with the two local demo emulators.');
const originalRules=fs.readFileSync('firestore.student-full.rules','utf8');
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8182,rules:originalRules}});
const testEnvs=[];
async function simulateClock(date,time){
 const ms=Date.parse(date+'T'+time+':00Z');
 const marker="return request.time-duration.value(3,'h');";
 assert.ok(originalRules.includes(marker));
 const rules=originalRules.replace(marker,'return timestamp.value('+ms+');');
 testEnvs.push(await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8182,rules}}));
 return new Date(date+'T'+time+':00-03:00');
}
async function restoreClock(){testEnvs.push(await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8182,rules:originalRules}}));}
const authURL='http://127.0.0.1:9099';
const apps=[];
const today=teamDay(new Date()), startDate=addCalendarDays(today,-7), weekday=new Date(today+'T12:00:00Z').getUTCDay();
const seasonId='fake-cycle',secret='Only-local-test-39!';
const task=(id,uid)=>({text:'Task '+id,seasonId,status:'todo',createdAt:'2027-02-10T12:00:00Z',author:'Fake '+id,createdBy:'Fake '+id,createdById:uid,participants:[{id,name:'Fake '+id}],dueDate:'',tag:'geral',priority:'normal',gearReward:0,estimatedMinutes:15,completionCriteria:'Fake result'});
const store={doc,collection,runTransaction,query,where};
async function identity(id,{verified=true}={}){
  const app=initializeApp({apiKey:'demo-api-key',projectId,authDomain:'localhost',appId:'1:123:web:demo'},'mock-'+id);apps.push(app);
  const auth=getAuth(app);connectAuthEmulator(auth,authURL,{disableWarnings:true});
  const db=getFirestore(app);connectFirestoreEmulator(db,'127.0.0.1',8182);
  const email=id+'@example.invalid';
  const {user}=await createUserWithEmailAndPassword(auth,email,secret);
  if(verified){
    await sendEmailVerification(user);
    const res=await fetch(authURL+'/emulator/v1/projects/'+projectId+'/oobCodes');
    assert.equal(res.status,200);
    const code=(await res.json()).oobCodes.find(item=>item.email===email&&item.requestType==='VERIFY_EMAIL');
    assert.ok(code);
    await applyActionCode(auth,code.oobCode);
  }
  await signOut(auth);
  const {user:account}=await signInWithEmailAndPassword(auth,email,secret);
  assert.equal(account.emailVerified,verified);
  return {auth,db,account,email,id};
}
try{
 await env.clearFirestore();
 const coach=await identity('coach'),a=await identity('a'),b=await identity('b'),c=await identity('c'),outside=await identity('outside'),unverified=await identity('unverified',{verified:false});
 await env.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   for(const entry of [coach,a,b,c,unverified]){
      const role=entry===coach?'admin':'student', id=role==='admin'?'':entry.id;
      const d={email:entry.email,active:true,role,studentId:id,name:'Fake '+entry.id};
      await seedSet(seedDoc(db,'securityVerifiedMembers',entry.account.uid),d);
      await seedSet(seedDoc(db,'weeklyReportMembers',entry.account.uid),d);
      if(id){
        await seedSet(seedDoc(db,'students',id),{name:'Fake '+id,status:id==='c'?'inactive':'active',xp:id==='a'?15:99,schoolGrades:{fake:9},xpLossNotifications:[]});
        await seedSet(seedDoc(db,'securityTeamDirectory',id),{id,name:'Fake '+id,status:id==='c'?'inactive':'active',specialty:'Fake specialty',station:'Fake station'});
      }
   }
   await seedSet(seedDoc(db,'teamSeasons',seasonId),{name:'Fake 2027',status:'active'});
   await seedSet(seedDoc(db,'students','selected'),{name:'Fake selected student',status:'active',xp:0});
   await seedSet(seedDoc(db,'settings','workspace_season'),{activeSeasonId:seasonId,activeSeasonName:'Fake 2027',studentProjectionVersion:0,managementProfile:{version:1,seasonId,startDate},planningConfig:{startDate,totalWeeks:36,trainingDays:[weekday],pauseWeeks:[],participantIds:['a','b'],captainIds:[],traineeIds:[],reportDueDay:5}});
   await seedSet(seedDoc(db,'tasks','a-task'),task('a',a.account.uid));
   await seedSet(seedDoc(db,'tasks','b-task'),task('b',b.account.uid));
   await seedSet(seedDoc(db,'tasks','coach-assigned'),{...task('a',coach.account.uid),assigneeId:'a',author:'Fake a'});
   await seedSet(seedDoc(db,'tasks','peer-shared'),{...task('b',coach.account.uid),participants:[{id:'b',name:'Fake b'},{id:'a',name:'Fake a'}]});
   await seedSet(seedDoc(db,'tasks','old-task'),{...task('a',a.account.uid),seasonId:'old'});
   await seedSet(seedDoc(db,'xpRecords','private-a'),{studentId:'a',amount:10,seasonId,reason:'Fake private note'});
   await seedSet(seedDoc(db,'xpLossRecords','private-a'),{studentId:'a',amount:-10,seasonId,reason:'Fake private note'});
   await seedSet(seedDoc(db,'seasonManagement',seasonId,'members','a'),{email:'a@example.invalid',occurrences:[],cases:[]});
   await seedSet(seedDoc(db,'attendanceSessions','fake'),{seasonId,entries:{a:{status:'excused',note:'Fake private note'}}});
 });
 console.log('PASS fake accounts and fixtures created');
 const coachUser=(await loadSecuritySession(coach.db,coach.account)).user;
 const managementPortal=await identity('guardian-management');
 await testGuardianPortalBoundaries({coach,a,b,c,outside,unverified,management:managementPortal,coachUser,seasonId,assertSucceeds,assertFails});
 const visitorApp=initializeApp({apiKey:'demo-api-key',projectId,appId:'1:123:web:demo'},'mock-no-account');apps.push(visitorApp);
 const visitorDb=getFirestore(visitorApp);connectFirestoreEmulator(visitorDb,'127.0.0.1',8182);
 await testGuardianCapability({coach,coachUser,visitor:{db:visitorDb},a,seasonId,assertSucceeds,assertFails,expireAccess:async id=>{
   const {updateDoc:seedUpdate,Timestamp:SeedTimestamp}=require('firebase/firestore');
   await env.withSecurityRulesDisabled(async ctx=>seedUpdate(seedDoc(ctx.firestore(),'guardianFamilyAccess',id),{expiresAt:SeedTimestamp.fromMillis(Date.now()-1000)}));
 }});

 assert.equal((await pendingStudentEnrollments({db:coach.db,account:coach.account})).enabled,false);
 await assert.rejects(requestStudentEnrollment({db:outside.db,account:outside.account,name:'Fake applicant'}));
 await activateStudentStage({db:coach.db,account:coach.account,confirmedStudentId:'a'});
 assert.equal((await pendingStudentEnrollments({db:coach.db,account:coach.account})).enabled,true);
 console.log('PASS stage disabled until coach explicitly activates selected roster');
 const aUser={...(await loadSecuritySession(a.db,a.account)).user,type:'student'};
 const bUser={...(await loadSecuritySession(b.db,b.account)).user,type:'student'};
 assert.equal(coachUser.role,'admin');assert.equal(aUser.studentId,'a');assert.equal(bUser.studentId,'b');
 for(const rejected of [c,outside,unverified])await assert.rejects(loadSecuritySession(rejected.db,rejected.account));
 await testTeamSkillsBoundaries({coach,a,b,c,outside,unverified,coachUser,seasonId,assertSucceeds,assertFails});
 const queries=studentTaskQueries({db:a.db,seasonId,user:aUser,store});
 const docs=(await Promise.all(queries.map(q=>assertSucceeds(getDocs(q))))).flatMap(s=>s.docs.map(d=>d.id));
 assert.deepEqual([...new Set(docs)].sort(),['a-task','coach-assigned','peer-shared']);
 await assertFails(getDocs(collection(a.db,'tasks')));
 await assertFails(getDoc(doc(a.db,'tasks','b-task')));
 await assertFails(getDoc(doc(a.db,'tasks','old-task')));
 await assertFails(getDocs(collection(a.db,'students')));
 await assertSucceeds(getDoc(doc(a.db,'students','a')));
 await assertFails(getDoc(doc(a.db,'students','b')));
 await assertSucceeds(getDocs(query(collection(a.db,'securityTeamDirectory'),where('status','==','active'))));
 await assertFails(getDoc(doc(a.db,'securityTeamDirectory','c')));
 for(const privatePath of [['xpRecords','private-a'],['xpLossRecords','private-a'],['seasonManagement',seasonId,'members','a'],['attendanceSessions','fake']])await assertFails(getDoc(doc(a.db,...privatePath)));
 await assertFails(updateDoc(doc(a.db,'students','a'),{xp:100000}));
 await assertFails(setDoc(doc(a.db,'securityVerifiedMembers',a.account.uid),{role:'admin',active:true}));
 // Actual task service: student submits, only coach approves and pays XP.
 const change={db:a.db,id:'a-task',seasonId,store,actor:aUser.name,actorId:aUser.uid,isAdmin:false};
 await assertSucceeds(changeTaskStage({...change,status:'doing',expectedStatus:'todo'}));
 await assertSucceeds(changeTaskStage({...change,status:'review',expectedStatus:'doing',details:{evidence:'Fake evidence'}}));
 await assertFails(updateDoc(doc(a.db,'tasks','a-task'),{status:'done'}));
 await assertFails(updateDoc(doc(a.db,'tasks','a-task'),{gearReward:9999}));
 await assertSucceeds(changeTaskStage({...change,db:coach.db,isAdmin:true,actor:coachUser.name,actorId:coachUser.uid,status:'done',expectedStatus:'review'}));
 assert.equal((await getDoc(doc(a.db,'students','a'))).data().xp,35);
 let statement=await readSecureStudentXp({db:a.db,account:a.account,seasonId});
 assert.equal(statement.xp,35);assert.equal(statement.statementReady,true);assert.equal(statement.records[0].amount,20);
 await assertSucceeds(adjustStudentXp({db:coach.db,user:{...coachUser,type:'admin'},studentId:'a',seasonId,operationId:'private-adjust',amount:-5,source:'manual',reason:'Fake confidential adjustment',notifyStudent:false}));
 statement=await readSecureStudentXp({db:a.db,account:a.account,seasonId});
 assert.equal(statement.xp,30);assert.equal(statement.records.find(r=>r.id==='private-adjust').reason,'');
 await assertFails(getDocs(collection(b.db,'students','a','xpStatements')));
 await assertSucceeds(undoStudentXp({db:coach.db,user:{...coachUser,type:'admin'},studentId:'a',seasonId,recordId:'private-adjust'}));
 statement=await readSecureStudentXp({db:a.db,account:a.account,seasonId});
 assert.equal(statement.xp,35);assert.equal(statement.records.find(r=>r.id==='private-adjust').undone,true);
 console.log('PASS redacted XP ledger and undo');
 await assertSucceeds(setDoc(doc(a.db,'tasks','self-created'),task('a',a.account.uid)));
 await assertFails(setDoc(doc(a.db,'tasks','forged'),task('b',a.account.uid)));
 const diary={studentId:'a',studentName:'Fake a',seasonId,text:'Fake diary entry',linkedTaskIds:['a-task'],weekId:1,weekName:'Fake week',date:'2027-02-10T12:00:00Z',tags:[],wordCount:3};
 await assertSucceeds(createDraftRecord({db:a.db,path:['students','a','logbook'],data:diary,draftId:'fake-diary'}));
 await assertFails(getDoc(doc(b.db,'students','a','logbook','fake-diary')));
 await assertFails(setDoc(doc(a.db,'students','b','logbook','forged'),{...diary,studentId:'b'}));
 console.log('PASS authenticated student task, XP and diary boundaries');
 // Actual shop transactions, real local Firebase Auth and rule evaluation.
 const coachGrant={db:coach.db,user:{...coachUser,type:'admin'},studentId:'a',coins:12,reason:'Fake grant',grantId:'grant-1',seasonId};
 await assertSucceeds(grantStudentGears(coachGrant));
 const shop={db:a.db,user:aUser,studentId:'a'};
 assert.equal((await purchaseGearItem({...shop,itemId:'frame-orbit'})).balance,32);
 console.log('PASS student purchase');
 await assertSucceeds(equipGearItem({...shop,itemId:'frame-none'}));
 console.log('PASS student equip');
 assert.equal((await refundGearItem({...shop,itemId:'frame-orbit'})).balance,52);
 const reward=await rewardGearContribution({...shop,type:'logbook',sourceId:'fake-diary'});
 assert.equal(reward.coins,5);
 assert.equal((await rewardGearContribution({...shop,type:'logbook',sourceId:'fake-diary'})).duplicate,true);
 assert.equal((await getDoc(doc(a.db,'studentGearProfiles','a'))).data().balance,57);
 await assertFails(setDoc(doc(a.db,'studentGearRewards','a__logbook__forged'),{studentId:'a',coins:9999,type:'logbook'}));
 console.log('PASS diary virtual contribution reward exactly once');
 await assertFails(getDoc(doc(b.db,'studentGearProfiles','a')));
 await assertFails(updateDoc(doc(a.db,'studentGearProfiles','a'),{balance:99999}));
 await assertFails(updateDoc(doc(a.db,'studentGearProfiles','a'),{growthPoints:99999}));
 await assertFails(setDoc(doc(a.db,'studentGearRefunds','a__2'),{studentId:'a',number:2,itemId:'frame-orbit',coins:20,createdAt:'2027-02-10T12:00:00Z'}));
 await assertFails(updateDoc(doc(a.db,'students','a'),{gearAppearance:{skin:'skin-lava'}}));
 await assertFails(setDoc(doc(a.db,'studentGearProfiles','a','manualGrants','forged'),{studentId:'a',coins:9999}));
 // Actual student management, coach reply, weekly closing, and isolated conduct projection.
 const studentClient=createKeylessStudentManagement({db:a.db,getAccount:()=>a.account,seasonId});
 const coachClient=createKeylessCoachManagement({db:coach.db,getAccount:()=>coach.account,seasonId});
 await studentClient.write({action:'help',message:'Fake help request'});
 await assert.rejects(studentClient.write({action:'help',message:'Second pending request'}),/pedido em aberto/);
 await studentClient.write({action:'closing',delivered:'Fake result',learned:'Fake learning',next:'Fake next action'});
 await coachClient.write({action:'answer-help',studentId:'a',date:today,response:'Fake guidance'});
 assert.equal((await studentClient.read({section:'daily',date:today})).records[0].help.response,'Fake guidance');
 const monday=addCalendarDays(today,-((weekday+6)%7));
 assert.equal((await studentClient.read({section:'weekly-closings',date:monday})).closings.length,1);
 await assertFails(getDoc(doc(b.db,'seasonManagement',seasonId,'days',today+'__a')));
 await assertFails(updateDoc(doc(a.db,'seasonManagement',seasonId,'days',today+'__a'),{help:{message:'Fake',at:'Fake',response:'Forged coach reply',answeredAt:'Fake'}}));
 await coachClient.write({action:'record',id:'fake-occurrence',studentId:'a',date:today,time:'08:00',rule:'distraction',status:'pending',facts:'Fictitious observed incident.'});
 let view=(await studentClient.read({section:'conduct'})).member;
 assert.equal(view.occurrences.length,1);assert.equal(view.occurrences[0].status,'pending');
 assert.equal(view.email,undefined);assert.equal(view.occurrences[0].recorded,undefined);
 await studentClient.write({action:'respond',id:'fake-occurrence',response:'Fake student explanation'});
 assert.equal((await coachClient.read({section:'conduct',studentId:'a'})).member.occurrences[0].response.text,'Fake student explanation');
 await coachClient.write({action:'confirm',studentId:'a',id:'fake-occurrence',followUp:'Fake coaching orientation'});
 view=(await studentClient.read({section:'conduct'})).member;
 assert.equal(view.occurrences[0].status,'confirmed');assert.equal(view.occurrences[0].response.text,'Fake student explanation');
 await assert.rejects(studentClient.write({action:'respond',id:'fake-occurrence',response:'Late response'}),/não está mais em análise/);
 await assertFails(getDoc(doc(b.db,'seasonManagement',seasonId,'studentConduct','a')));
 await assertFails(getDoc(doc(a.db,'seasonManagement',seasonId,'members','a')));
 await assertFails(updateDoc(doc(a.db,'seasonManagement',seasonId,'studentConduct','a'),{pendingIds:['fake-occurrence']}));
 console.log('PASS daily help/coach response/weekly closing and isolated conduct/manifestation');
 // Training uses actual server time. Create a fixture for the other completed block if in a work window.
 const time=trainingTime(new Date());
 const block=time>='07:15'&&time<'09:00'?'first':time>='09:30'&&time<'10:40'?'second':time>='10:40'&&time<'11:00'?'result':null;
 const evidence={id:'fake-evidence',action:'training-evidence',date:today,block:block||'first',activity:'practical',text:'Fake description of prototype testing',source:'',photo:'data:image/jpeg;base64,/9j/AAAAAA=='};
 if(block){
   await studentClient.write(evidence);
   const assessment=(await studentClient.read({section:'training-assessment'})).current[0];
   assert.equal(assessment.evidence[block].id,evidence.id);
   assert.equal((await studentClient.read({section:'training-photo',date:today,block})).photo,evidence.photo);
   await assertFails(getDoc(doc(b.db,'seasonManagement',seasonId,'trainingAssessments',today+'__a','photos',block)));
   await assert.rejects(studentClient.write({...evidence,id:'duplicate'}),/Já há/);
 }
 await assertFails(updateDoc(doc(a.db,'seasonManagement',seasonId,'trainingAssessments',today+'__a'),{review:{decision:'validated',question:'Fake',explanation:'Fake',at:'fake'}}));
 console.log('PASS training evidence boundaries with actual server clock, block='+block);
 // Deterministic emulator-only clock substitution: exact same predicates,
 // covering windows that are not open at the instant this test executes.
 let fakeNow=await simulateClock(today,'08:00');
 const timedStudent=createKeylessStudentManagement({db:b.db,getAccount:()=>b.account,seasonId,now:()=>fakeNow});
 const timedCoach=createKeylessCoachManagement({db:coach.db,getAccount:()=>coach.account,seasonId,now:()=>fakeNow});
 await timedStudent.write({...evidence,id:'first-fake',block:'first'});
 await assert.rejects(timedStudent.write({...evidence,id:'early-second',block:'second'}),/horário/);
 fakeNow=await simulateClock(today,'09:45');
 await timedStudent.write({...evidence,id:'second-fake',block:'second'});
 fakeNow=await simulateClock(today,'10:50');
 const presentation={action:'training-submit',date:today,id:'fake-presentation',delivered:'Fake results',learned:'Fake learning',next:'Fake next step'};
 await assert.rejects(timedStudent.write(presentation),/três evidências/);
 // Attempt direct document write without the mandatory result photo: Firestore must reject independently of UI.
 await assertFails(updateDoc(doc(b.db,'seasonManagement',seasonId,'trainingAssessments',today+'__b'),{presentation:{id:'direct-bypass',delivered:'Fake results',learned:'Fake learning',next:'Fake next step',at:fakeNow.toISOString()}}));
 await timedStudent.write({...evidence,id:'result-fake',block:'result'});
 assert.equal((await timedCoach.read({section:'training-photo',date:today,studentId:'b',block:'result'})).photo,evidence.photo);
 await assertFails(getDoc(doc(a.db,'seasonManagement',seasonId,'trainingAssessments',today+'__b','photos','result')));
 const delivered=await timedStudent.write(presentation);assert.equal(delivered.assessment.presentation.id,'fake-presentation');
 assert.equal((await timedStudent.write(presentation)).assessment.presentation.id,'fake-presentation');
 await assert.rejects(timedCoach.write({action:'training-presented',studentId:'b',date:today}),/11h/);
 fakeNow=await simulateClock(today,'11:05');
 await timedCoach.write({action:'training-presented',studentId:'b',date:today});
 assert.ok((await timedCoach.read({section:'training-assessment'})).current.find(record=>record.studentId==='b').presentedAt);
 await timedCoach.write({action:'training-review',studentId:'b',date:today,question:'Fake review question',explanation:'Fake review explanation',decision:'validated'});
 assert.equal((await timedStudent.read({section:'training-assessment'})).current[0].review.decision,'validated');
 fakeNow=await simulateClock(addCalendarDays(today,7),'08:00');
 assert.equal((await timedStudent.read({section:'training-assessment'})).previous.find(record=>record.studentId==='b').review.decision,'validated');
 await restoreClock();
 console.log('PASS three training blocks, submission, idempotency and coach review with deterministic emulator clock');
 // Verified applicant never grants their own role; technical approval binds a selected roster profile.
 await assert.rejects(loadSecuritySession(outside.db,outside.account));
 assert.equal(await requestStudentEnrollment({db:outside.db,account:outside.account,name:'Fake applicant'}),'pending');
 await assertFails(updateDoc(doc(outside.db,'studentEnrollmentRequests',outside.account.uid),{status:'approved',studentId:'selected'}));
 await assertFails(setDoc(doc(outside.db,'securityVerifiedMembers',outside.account.uid),{role:'admin'}));
 assert.equal((await pendingStudentEnrollments({db:coach.db,account:coach.account})).requests.length,1);
 await approveStudentEnrollment({db:coach.db,account:coach.account,uid:outside.account.uid,studentId:'selected'});
 assert.equal((await loadSecuritySession(outside.db,outside.account)).user.studentId,'selected');
 await assertFails(getDoc(doc(outside.db,'students','a')));
 await assert.rejects(approveStudentEnrollment({db:coach.db,account:coach.account,uid:outside.account.uid,studentId:'selected'}));
 await assert.rejects(requestStudentEnrollment({db:unverified.db,account:unverified.account,name:'Fake unverified'}));
 console.log('PASS enrollment approval without self-granted access');
 // Compact document/weekly report workflow. Fictitious content, no emails.
 const reportDetails={title:'Fake weekly report',week:'Fake week',description:'Fake description',reportDate:today,linkedTaskIds:['a-task']};
 const file=new File(['%PDF-1.4\nFake local test document\n%%EOF'],'fake.pdf',{type:'application/pdf'});
 const report=(await saveFreeReport({db:a.db,account:a.account,details:reportDetails,file})).report;
 assert.equal(report.fileSize,file.size);
 const document=await getFreeReportFile({db:coach.db,account:coach.account,id:report.id});
 assert.equal(await document.blob.text(),await file.text());
 await assertFails(getDoc(doc(b.db,'weeklyReports',report.id)));
 await assertFails(getDoc(doc(b.db,'weeklyReportDocuments',report.id)));
 await assertFails(updateDoc(doc(a.db,'weeklyReports',report.id),{studentId:'b',revision:2}));
 await assertFails(updateDoc(doc(a.db,'weeklyReportDocuments',report.id),{data:'AAAA'}));
 await assert.rejects(saveFreeReport({db:a.db,account:a.account,details:reportDetails,file}),/mudou/);
 const edited=(await saveFreeReport({db:a.db,account:a.account,id:report.id,details:{...reportDetails,title:'Fake updated report'},expectedRevision:1})).report;
 assert.equal(edited.revision,2);assert.equal(edited.fileRevision,1);
 await markFreeReportRead({db:coach.db,account:coach.account,id:report.id});
 await assertSucceeds(getDocs(query(collection(a.db,'weeklyReports'),where('userId','==',a.account.uid),where('studentId','==','a'))));
 await assertFails(getDocs(collection(a.db,'weeklyReports')));
 await withdrawFreeReport({db:a.db,account:a.account,id:report.id});
 assert.equal((await getDoc(doc(coach.db,'weeklyReports',report.id))).data().status,'withdrawn');
 await assertSucceeds(getDoc(doc(coach.db,'weeklyReportDocuments',report.id)));
 await assertFails(getDoc(doc(a.db,'weeklyReportDocuments',report.id)));
 const exempt=await saveFreeReportExemption({db:coach.db,account:coach.account,seasonId,weekStart:monday,studentId:'a',exempt:true,reason:'Fake exemption'});
 assert.equal(exempt.exemptions.a.exempt,true);
 await assertFails(getDoc(doc(a.db,'weeklyReportExemptions',seasonId,'weeks',monday,'members','a')));
 await saveFreeReport({db:b.db,account:b.account,details:{...reportDetails,title:'Fake visible report',linkedTaskIds:[]},file});
 console.log('PASS report submission, private download, revision conflict, read marker, withdrawal history and coach exemptions');
 // Team-shared projections, not raw team records.
 const fakeEvent={id:'fake-agenda',seasonId,title:'Fake team agenda',description:'Fake shared event',date:today,time:'10:00',location:'Fake location',type:'Treino',priority:'normal',status:'pending',author:'Fake Coach'};
 await syncStudentAgenda({db:coach.db,seasonId,events:[fakeEvent]});
 const sharedAgenda=await assertSucceeds(getDocs(query(collection(b.db,'studentAgenda',seasonId,'events'),where('active','==',true))));
 assert.equal(sharedAgenda.docs[0].data().title,'Fake team agenda');
 await assertFails(updateDoc(doc(b.db,'studentAgenda',seasonId,'events','fake-agenda'),{title:'forged'}));
 const plan=newCompetitionPlan();plan.event.name='Fake team competition';
 await saveCompetitionWorkspace({db:coach.db,user:{...coachUser,type:'admin'},seasonId,plan,expectedRevision:0,mutationId:'fake-plan'});
 assert.equal((await assertSucceeds(getDoc(doc(b.db,'studentCompetition',seasonId)))).data().plan.event.name,'Fake team competition');
 await assertFails(getDoc(doc(b.db,'competitionWorkspaces',seasonId)));
 console.log('PASS team agenda and competition projections');

 // Handoff notes are operational team content, projected with existing agenda
 // permissions. No student can author or edit either document, and withdrawal
 // must remain effective even if a coach has a stale pre-withdrawal snapshot.
 const handoffInput={db:coach.db,user:{...coachUser,type:'admin'},seasonId,id:'handoff-fake-test',date:today,today,front:'Garras',result:'Garra V2: 2 de 5',evidence:'Foto em oficina fictícia',next:'Repetir 5 testes',reviewed:true};
 const handoff=await assertSucceeds(publishRotationHandoff(handoffInput));
 const handoffRef=db=>doc(db,'studentAgenda',seasonId,'events',handoff.id);
 const originalRef=db=>doc(db,'events',handoff.id);
 assert.match((await assertSucceeds(getDoc(handoffRef(b.db)))).data().description,/Garra V2/);
 await assertFails(getDoc(originalRef(b.db)));
 await assertFails(updateDoc(handoffRef(b.db),{description:'forged'}));
 await assertFails(deleteDoc(originalRef(b.db)));
 await assertFails(setDoc(doc(b.db,'events','fake-peer-handoff'),{type:'Passagem de bastão'}));
 await assertFails(getDoc(handoffRef(visitorDb)));
 await assertFails(getDoc(handoffRef(unverified.db)));
 await env.withSecurityRulesDisabled(async context=>{
   await seedSet(seedDoc(context.firestore(),'studentAgenda','archived-fake','events','handoff-archive'),{...(await getDoc(handoffRef(coach.db))).data(),seasonId:'archived-fake'});
 });
 await assertFails(getDoc(doc(b.db,'studentAgenda','archived-fake','events','handoff-archive')));
 await assertSucceeds(withdrawRotationHandoff({...handoffInput,note:handoff}));
 await assertFails(getDoc(handoffRef(b.db)));
 await syncStudentAgenda({db:coach.db,seasonId,events:[fakeEvent,handoff]});
 await assertFails(getDoc(handoffRef(b.db)));
 assert.equal((await getDoc(handoffRef(coach.db))).data().description,'');
 console.log('PASS private handoff: active students see reviewed team projection, coach-only publish/withdraw, archived/unauthenticated denied, stale sync cannot restore it');

 // Version freeze uses the existing coach-only engineering workspace and
 // curated team projection. No source images or private engineering records
 // are included and re-opening preserves the previous immutable entry.
 const sampleRobot={id:'official-robot',seasonId,name:'Robô fictício',version:'V2',date:today,changes:'Chassi revisado',testResult:'4 de 5',image:'data:image/png;base64,abcd'};
 const sampleGripper={...sampleRobot,id:'official-gripper',name:'Garra fictícia'};
 await assertSucceeds(setDoc(doc(coach.db,'robotVersions',sampleRobot.id),sampleRobot));
 await assertSucceeds(setDoc(doc(coach.db,'attachments',sampleGripper.id),sampleGripper));
 const freezeInput={db:coach.db,user:{...coachUser,type:'admin'},seasonId,expectedRevision:0,action:'freeze',mutationId:'mock-official-version',selectedRobot:versionReference(sampleRobot,seasonId),selectedGrippers:[versionReference(sampleGripper,seasonId)],reason:'Teste fictício revisado',confirmed:true};
 const frozen=await assertSucceeds(saveOfficialCompetitionVersion(freezeInput));
 assert.equal(frozen.robot.version,'V2');
 const verId='version-'+seasonId+'-00000001';
 const versionRef=db=>doc(db,'studentAgenda',seasonId,'events',verId);
 const projection=(await assertSucceeds(getDoc(versionRef(b.db)))).data();
 assert.match(projection.description,/Robô fictício/);
 assert.equal(projection.description.includes('data:image'),false);
 await assertFails(getDoc(doc(b.db,'events',verId)));
 await assertFails(getDoc(doc(b.db,'robotVersions',sampleRobot.id)));
 await assertFails(getDoc(doc(b.db,'teamSeasons',seasonId,'workspace','official-competition-version')));
 await assertFails(updateDoc(versionRef(b.db),{description:'forged'}));
 await assertFails(getDoc(versionRef(visitorDb)));
 await assertFails(getDoc(versionRef(unverified.db)));
 const reopened=await assertSucceeds(saveOfficialCompetitionVersion({...freezeInput,expectedRevision:1,action:'reopen',reason:'Ajuste óptico fictício',mutationId:'mock-reopen-version'}));
 assert.equal(reopened.action,'reopen');
 assert.equal((await assertSucceeds(getDoc(versionRef(b.db)))).data().description,projection.description);
 const reopenedRef=doc(b.db,'studentAgenda',seasonId,'events','version-'+seasonId+'-00000002');
 assert.match((await assertSucceeds(getDoc(reopenedRef))).data().description,/"action":"reopen"/);
 console.log('PASS frozen competition version: explicit coach action, exact refs, private source denied, team projection and reopen history');

 // Manual confirmation is immutable, individually scoped and bound to the
 // currently published edition, without touching student performance data.
 const manualInput={db:coach.db,user:{...coachUser,type:'admin'},seasonId,sections:defaultManualSections(),expectedRevision:0,confirmed:true,mutationId:'manual-v1'};
 const manualOne=await assertSucceeds(publishMemberManual(manualInput));
 assert.equal(manualOne.revision,1);
 const manualProjection=db=>doc(db,'studentAgenda',seasonId,'events',manualOne.id);
 await assertSucceeds(getDoc(manualProjection(a.db)));
 await assertFails(getDoc(manualProjection(visitorDb)));
 const ownUser={type:'student',studentId:'a',uid:a.account.uid};
 const ownAck={db:a.db,user:ownUser,seasonId,eventId:manualOne.id,confirmed:true};
 const receipt=await assertSucceeds(acknowledgeMemberManual(ownAck));
 assert.equal(receipt.studentId,'a');
 assert.ok(receipt.at);
 assert.equal((await assertSucceeds(readManualAcknowledgements({...ownAck,db:coach.db,user:{type:'admin'}}))).length,1);
 const ackRef=(db,edition,id)=>doc(db,'memberManualAcknowledgements',seasonId,'versions',edition,'members',id);
 await assertFails(getDoc(ackRef(b.db,manualOne.id,'a')));
 await assertFails(getDoc(ackRef(visitorDb,manualOne.id,'a')));
 await assertFails(getDoc(ackRef(unverified.db,manualOne.id,'a')));
 await assertFails(getDocs(collection(a.db,'memberManualAcknowledgements',seasonId,'versions',manualOne.id,'members')));
 await assertFails(updateDoc(ackRef(a.db,manualOne.id,'a'),{acknowledgedAt:serverTimestamp()}));
 await assertFails(deleteDoc(ackRef(coach.db,manualOne.id,'a')));
 const bManualUser={type:'student',studentId:'b',uid:b.account.uid};
 const forged={seasonId,manualId:manualOne.id,studentId:'b',actorUid:a.account.uid,acknowledgedAt:serverTimestamp()};
 await assertFails(setDoc(ackRef(b.db,manualOne.id,'b'),forged));
 const manualTwo=await assertSucceeds(publishMemberManual({...manualInput,expectedRevision:1,sections:{...manualInput.sections,commitment:manualInput.sections.commitment+' Dividam o trabalho.'},mutationId:'manual-v2'}));
 await assertFails(acknowledgeMemberManual({db:b.db,user:bManualUser,seasonId,eventId:manualOne.id,confirmed:true}));
 await assertSucceeds(acknowledgeMemberManual({db:b.db,user:bManualUser,seasonId,eventId:manualTwo.id,confirmed:true}));
 assert.equal((await assertSucceeds(readManualAcknowledgements({...ownAck,eventId:manualTwo.id}))).length,0);
 assert.equal((await assertSucceeds(readManualAcknowledgements({...ownAck}))).length,1);
 await assertFails(setDoc(ackRef(coach.db,manualTwo.id,'a'),{seasonId,manualId:manualTwo.id,studentId:'a',actorUid:a.account.uid,acknowledgedAt:serverTimestamp()}));
 console.log('PASS member manual: coach publication, current-version acknowledgment, individual scope, immutable server timestamp and new edition reset');



 // Revocation is enforced by the backend even when an old auth token still exists.
 await assertSucceeds(updateDoc(doc(coach.db,'students','a'),{status:'inactive'}));
 await assertFails(getDoc(doc(a.db,'students','a')));
 await assertFails(getDoc(doc(a.db,'tasks','a-task')));
 await assertFails(getDoc(doc(a.db,'studentGearProfiles','a')));
 await assert.rejects(loadSecuritySession(a.db,a.account));
 console.log('PASS local authentication (6 fictitious identities), active/inactive enrollment, scoped tasks, submission and coach XP, diary, wallet/shop/refund, private access and revocation.');
}finally{await Promise.all(apps.map(deleteApp));await Promise.all(testEnvs.map(item=>item.cleanup()));await env.cleanup();}
