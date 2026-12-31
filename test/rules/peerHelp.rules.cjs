// Run against local Firestore emulator only; uses a fresh demo project and removes
// its test data. FIRESTORE_EMULATOR_HOST must explicitly point at localhost.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const load=process.env.PEER_HELP_TEST_MODULE_DIR?createRequire(path.join(process.env.PEER_HELP_TEST_MODULE_DIR,'package.json')):require;
const {initializeTestEnvironment,assertSucceeds,assertFails}=load('@firebase/rules-unit-testing');
const {doc,collection,query,where,getDoc,getDocs,setDoc,updateDoc,serverTimestamp}=load('firebase/firestore');
const host=process.env.FIRESTORE_EMULATOR_HOST;
if(!/^127\.0\.0\.1:\d+$/.test(host||''))throw Error('Use apenas o emulador Firestore local.');
(async()=>{
 const env=await initializeTestEnvironment({projectId:'demo-newgears-peer-help',firestore:{host:'127.0.0.1',port:Number(host.split(':')[1]),rules:fs.readFileSync(path.join(__dirname,'../../firestore.student-full.rules'),'utf8')}});
 try{
  await env.clearFirestore();
  const members=[['coach','admin',''],['ana','student','ana'],['leo','student','leo'],['bia','student','bia'],['inactive','student','inactive']];
  await env.withSecurityRulesDisabled(async context=>{
   const db=context.firestore();
   await setDoc(doc(db,'settings/workspace_season'),{activeSeasonId:'2027',studentProjectionVersion:1});
   for(const [uid,role,studentId] of members){
    const member={email:uid+'@example.test',active:true,role,studentId};
    await setDoc(doc(db,'securityVerifiedMembers',uid),member);
    await setDoc(doc(db,'weeklyReportMembers',uid),member);
    if(studentId)await setDoc(doc(db,'students',studentId),{name:uid,status:uid==='inactive'?'inactive':'active'});
   }
  });
  const dbFor=uid=>env.authenticatedContext(uid,{email:uid+'@example.test',email_verified:true}).firestore();
  const [coach,ana,leo,bia,inactive,guardian]=['coach','ana','leo','bia','inactive','guardian'].map(dbFor),anonymous=env.unauthenticatedContext().firestore();
  const ref=(db,id='first',season='2027')=>doc(db,'peerHelpSeasons',season,'sessions',id);
  const rows=db=>collection(db,'peerHelpSeasons','2027','sessions');
  const fresh=()=>({seasonId:'2027',learnerId:'ana',learnerName:'ana',topic:'code',goal:'Testar sensores',status:'requested',mentorId:'',mentorName:'',practiceDate:'',learnerReflection:'',mentorReflection:'',revision:1,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
  await assertSucceeds(setDoc(ref(ana),fresh()));
  await assertFails(setDoc(ref(bia,'forged'),fresh()));
  await assertFails(setDoc(ref(ana,'forged'),{...fresh(),mentorId:'leo',mentorName:'leo'}));
  await assertFails(setDoc(ref(ana,'forged'),{...fresh(),xp:100}));
  await assertFails(setDoc(ref(ana,'old','2026'),{...fresh(),seasonId:'2026'}));
  await assertFails(setDoc(ref(inactive,'inactive'),{...fresh(),learnerId:'inactive',learnerName:'inactive'}));
  await assertSucceeds(getDoc(ref(ana)));
  await assertFails(getDoc(ref(leo)));
  await assertFails(getDoc(ref(guardian)));
  await assertFails(getDoc(ref(anonymous)));
  await assertFails(getDocs(rows(ana)));
  assert.equal((await assertSucceeds(getDocs(query(rows(ana),where('learnerId','==','ana'))))).size,1);
  await assertFails(getDocs(query(rows(bia),where('learnerId','==','ana'))));
  const assign={status:'scheduled',mentorId:'leo',mentorName:'leo',practiceDate:'2027-02-03',revision:2,updatedAt:serverTimestamp()};
  await assertFails(updateDoc(ref(ana),assign));
  await assertFails(updateDoc(ref(coach),{...assign,mentorId:'ana',mentorName:'ana'}));
  await assertSucceeds(updateDoc(ref(coach),assign));
  assert.equal((await assertSucceeds(getDocs(query(rows(leo),where('mentorId','==','leo'))))).size,1);
  await assertFails(getDoc(ref(bia)));
  await assertFails(updateDoc(ref(leo),{learnerReflection:'repeated',revision:3,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(ana),{learnerReflection:'repeated',learnerId:'bia',revision:3,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(ana),{learnerReflection:'repeated',goal:'changed',revision:3,updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(ref(ana),{learnerReflection:'repeated',revision:3,updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(ref(leo),{mentorReflection:'listened',revision:4,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(leo),{status:'reviewed',revision:5,updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(ref(coach),{status:'reviewed',revision:5,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref(ana),{learnerReflection:'explained',revision:6,updatedAt:serverTimestamp()}));
  await env.withSecurityRulesDisabled(async context=>{
   await updateDoc(doc(context.firestore(),'settings/workspace_season'),{activeSeasonId:'2028'});
  });
  await assertFails(getDoc(ref(ana)));
  await assertFails(setDoc(ref(ana,'new'),fresh()));
  console.log('PASS peer help Firestore rules: coach, participants, third parties, anonymous, old season and immutable fields');
 }finally{await env.cleanup();}
})().catch(err=>{console.error(err);process.exitCode=1;});
