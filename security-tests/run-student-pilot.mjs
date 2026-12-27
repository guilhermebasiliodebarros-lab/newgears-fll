import fs from 'node:fs';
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
import {purchaseGearItem,equipGearItem,refundGearItem} from '../src/services/gearShop.js';
import {grantStudentGears} from '../src/services/gearGrants.js';
import {gearProfile} from '../src/utils/gearShop.js';
import {createDraftRecord} from '../src/services/draftRecords.js';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc:seedDoc,setDoc:seedSet}=require('firebase/firestore');
const projectId='demo-newgears-security';
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8182'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099') throw Error('Run only with the two local demo emulators.');
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8182,rules:fs.readFileSync('firestore.student-pilot.rules','utf8')}});
const authURL='http://127.0.0.1:9099';
const apps=[];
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
   await seedSet(seedDoc(db,'settings','workspace_season'),{activeSeasonId:seasonId,activeSeasonName:'Fake 2027',managementProfile:{version:1,seasonId,startDate:'2027-02-01'}});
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
 const aUser={...(await loadSecuritySession(a.db,a.account)).user,type:'student'};
 const bUser={...(await loadSecuritySession(b.db,b.account)).user,type:'student'};
 assert.equal(coachUser.role,'admin');assert.equal(aUser.studentId,'a');assert.equal(bUser.studentId,'b');
 for(const rejected of [c,outside,unverified])await assert.rejects(loadSecuritySession(rejected.db,rejected.account));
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
 assert.deepEqual(await readSecureStudentXp({db:a.db,account:a.account,seasonId}),{xp:35,records:[],statementReady:false});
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
 await assertFails(getDoc(doc(b.db,'studentGearProfiles','a')));
 await assertFails(updateDoc(doc(a.db,'studentGearProfiles','a'),{balance:99999}));
 await assertFails(updateDoc(doc(a.db,'studentGearProfiles','a'),{growthPoints:99999}));
 await assertFails(setDoc(doc(a.db,'studentGearRefunds','a__2'),{studentId:'a',number:2,itemId:'frame-orbit',coins:20,createdAt:'2027-02-10T12:00:00Z'}));
 await assertFails(updateDoc(doc(a.db,'students','a'),{gearAppearance:{skin:'skin-lava'}}));
 await assertFails(setDoc(doc(a.db,'studentGearProfiles','a','manualGrants','forged'),{studentId:'a',coins:9999}));
 // Revocation is enforced by the backend even when an old auth token still exists.
 await assertSucceeds(updateDoc(doc(coach.db,'students','a'),{status:'inactive'}));
 await assertFails(getDoc(doc(a.db,'students','a')));
 await assertFails(getDoc(doc(a.db,'tasks','a-task')));
 await assertFails(getDoc(doc(a.db,'studentGearProfiles','a')));
 await assert.rejects(loadSecuritySession(a.db,a.account));
 console.log('PASS local authentication (6 fictitious identities), active/inactive enrollment, scoped tasks, submission and coach XP, diary, wallet/shop/refund, private access and revocation.');
}finally{await Promise.all(apps.map(deleteApp));await env.cleanup();}
