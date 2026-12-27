import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,deleteDoc,runTransaction,collection,getDocs,query,orderBy,limit,writeBatch}=require('firebase/firestore');
import {grantStudentGears} from '../src/services/gearGrants.js';
import {changeTaskStage} from '../src/services/taskWorkflow.js';
import {gearProfile} from '../src/utils/gearShop.js';
if(!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Somente emulador.');
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const env=await initializeTestEnvironment({projectId:'demo-newgears-security',firestore:{host,port:Number(port),rules:fs.readFileSync(process.env.NEWGEARS_TEST_RULES || 'firestore.coach-operations.rules','utf8')}});
const seasonId='fake-cycle';
const store={doc,runTransaction};
const user={type:'admin',uid:'coach',name:'Fake Coach'};
const task={text:'Fake task',status:'review',seasonId,gearReward:25,evidence:'Fake evidence',participants:['a','b','c'].map(id=>({id,name:'Fake '+id}))};
const grant={studentId:'a',coins:12,reason:'Fake grant',grantId:'fakeGrant',seasonId,store,user};
const approve={id:'test',status:'done',expectedStatus:'review',expectedGearReward:25,isAdmin:true,actor:user.name,actorId:user.uid,seasonId,store};
try {
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();
  for(const [uid,role,id] of [['coach','admin',''],['a','student','a'],['b','student','b'],['c','student','c'],['off','student','off']]){
    const m={email:uid+'@example.invalid',name:'Fake '+uid,active:true,role,studentId:id};
    await setDoc(doc(db,'securityVerifiedMembers',uid),m);
    await setDoc(doc(db,'weeklyReportMembers',uid),m);
    if(id) await setDoc(doc(db,'students',id),{name:'Fake '+id,status:id==='off'?'inactive':'active',xp:0});
  }
  await setDoc(doc(db,'settings','workspace_season'),{activeSeasonId:seasonId,managementProfile:{version:1,seasonId,startDate:'2027-02-01'},...(process.env.NEWGEARS_STUDENT_STAGE==='1'?{studentProjectionVersion:1}:{})});
  await setDoc(doc(db,'tasks','test'),task);
  await setDoc(doc(db,'weeklyReportMembers','legacy-only'),{email:'legacy-only@example.invalid',name:'Fake',active:true,role:'admin',studentId:''});
  await setDoc(doc(db,'securityVerifiedMembers','mismatch'),{email:'mismatch@example.invalid',name:'Fake',active:true,role:'admin',studentId:''});
  await setDoc(doc(db,'weeklyReportMembers','mismatch'),{email:'mismatch@example.invalid',name:'Fake',active:true,role:'student',studentId:'a'});
  await setDoc(doc(db,'studentGearProfiles','b'),{...gearProfile('b'),balance:90,earned:110,spent:20,owned:[...gearProfile('b').owned,'frame-orbit'],equipped:{...gearProfile('b').equipped,frame:'frame-orbit'},refundCount:0,refundableItems:['frame-orbit'],growthPoints:10,contributionCounts:{logbook:2}});
 });
 const db=(uid,verified=true)=>env.authenticatedContext(uid,{email:uid+'@example.invalid',email_verified:verified}).firestore();
 const coach=db('coach'),a=db('a'),b=db('b'),off=db('off'),unverified=db('coach',false),outsider=db('outsider'),guest=env.unauthenticatedContext().firestore(), legacy=db('legacy-only'), mismatch=db('mismatch'),wrongEmail=env.authenticatedContext('coach',{email:'other@example.invalid',email_verified:true}).firestore();
 const wallet=id=>doc(coach,'studentGearProfiles',id);
 const receipt=(id,kind,grantId)=>doc(coach,'studentGearProfiles',id,kind,grantId);
 await assertSucceeds(grantStudentGears({...grant,db:coach}));
 assert.equal((await grantStudentGears({...grant,db:coach})).duplicate,true);
 assert.equal((await getDoc(wallet('a'))).data().balance,52);
 await assert.rejects(grantStudentGears({...grant,db:coach,studentId:'off',grantId:'inactive'}),/aluno ativo/);
 await assert.rejects(grantStudentGears({...grant,db:coach,seasonId:'old',grantId:'old'}),/temporada mudou/);
 for(const actor of [a,b,off,unverified,outsider,guest,legacy,mismatch,wrongEmail]){
   await assertFails(grantStudentGears({...grant,db:actor,grantId:'forged'}));
   await assertFails(updateDoc(doc(actor,'studentGearProfiles','a'),{balance:9999}));
   await assertFails(setDoc(doc(actor,'studentGearProfiles','a','manualGrants','forged'),{studentId:'a',coins:9999}));
 }
 await assertFails(updateDoc(wallet('a'),{balance:9999,earned:9999}));
 await assertFails(updateDoc(receipt('a','manualGrants','fakeGrant'),{coins:9999}));
 await assertFails(deleteDoc(receipt('a','manualGrants','fakeGrant')));
 await assertFails(setDoc(receipt('a','manualGrants','orphan'),{...((await getDoc(receipt('a','manualGrants','fakeGrant'))).data()),grantId:'orphan'}));
 // Exercise direct Firestore requests that bypass client validation.
 const directGrant=async ({id='a',grantId='fake-direct',season=seasonId,coins=1,actorId='coach',patch={}}={})=>{
   const current=gearProfile(id,(await getDoc(wallet(id))).data());
   const now='2027-02-17T14:00:00Z';
   const batch=writeBatch(coach);
   batch.set(wallet(id),{...current,balance:current.balance+coins,earned:current.earned+coins,updatedAt:now,lastAction:{type:'manual_grant',id:grantId,coins},...patch});
   batch.set(receipt(id,'manualGrants',grantId),{studentId:id,grantId,seasonId:season,coins,reason:'Fake direct grant',actorId,actorName:'Fake Coach',createdAt:now});
   return batch.commit();
 };
 await assertFails(directGrant({id:'off'}));
 await assertFails(directGrant({season:'old'}));
 await assertFails(directGrant({actorId:'other'}));
 await assertFails(directGrant({coins:10001}));
 await assertFails(directGrant({patch:{spent:999}}));
 await assertFails(directGrant({patch:{owned:['skin-lava']}}));
 await assertFails(directGrant({patch:{growthPoints:9999}}));
 await assertFails(directGrant({grantId:'fakeGrant'}));
 await assertSucceeds(updateDoc(doc(coach,'settings','workspace_season'),{transitionLock:{startedAt:'fake'}}));
 await assertFails(directGrant());
 await assertSucceeds(updateDoc(doc(coach,'settings','workspace_season'),{transitionLock:null}));
 assert.equal((await getDoc(wallet('a'))).data().balance,52);
 const oldB=(await getDoc(wallet('b'))).data();
 const result=await assertSucceeds(changeTaskStage({...approve,db:coach}));
 assert.deepEqual(result,{rewardedStudents:3,coinsPerStudent:25,xpRecipients:3,xpPerStudent:20});
 for(const id of ['a','b','c']){
    const w=(await getDoc(wallet(id))).data();
    assert.equal(w.balance,id==='a'?77:id==='b'?115:65);
    assert.equal(w.earned,w.balance+w.spent);
    assert.equal((await getDoc(receipt(id,'taskGrants','test'))).data().coins,25);
    assert.equal((await getDoc(doc(coach,'students',id))).data().xp,20);
 }
 const nextB=(await getDoc(wallet('b'))).data();
 for(const key of ['spent','owned','equipped','refundCount','refundableItems','growthPoints','contributionCounts'])assert.deepEqual(nextB[key],oldB[key]);
 await assertSucceeds(changeTaskStage({...approve,db:coach,status:'review',expectedStatus:'done',details:{evidence:'Fake review'}}));
 await assertSucceeds(changeTaskStage({...approve,db:coach}));
 assert.equal((await getDoc(wallet('b'))).data().balance,115);
 assert.equal((await getDoc(doc(coach,'students','b'))).data().xp,20);
 await assertSucceeds(getDocs(query(collection(coach,'studentGearProfiles','a','taskGrants'),orderBy('createdAt','desc'),limit(10))));
 await assertSucceeds(getDoc(doc(a,'studentGearProfiles','a','manualGrants','fakeGrant')));
 for(const actor of [b,off,outsider,guest,unverified]) await assertFails(getDoc(doc(actor,'studentGearProfiles','a','manualGrants','fakeGrant')));
 await assertFails(getDoc(doc(a,'xpRecords','private')));
 await assertFails(getDoc(doc(a,'seasonManagement',seasonId)));
 await assertFails(setDoc(doc(coach,'securityVerifiedMembers','fake'),{role:'admin'}));
 console.log('PASS coach Gears: manual grants, all three Kanban credits and XP, retry, wallet preservation, privacy and immutable receipts.');
}finally{await env.cleanup();}
