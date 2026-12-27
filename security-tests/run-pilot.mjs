import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING || '.', 'package.json'));
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where } = require('firebase/firestore');
const projectId = 'demo-newgears-security';
if (!process.env.FIRESTORE_EMULATOR_HOST || !projectId.startsWith('demo-')) throw new Error('Use exclusivamente emulador local.');
const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(':');
const claims = (uid, verified = true) => ({ email: uid + '@example.invalid', email_verified: verified });
const seed = async (env) => env.withSecurityRulesDisabled(async (context) => {
  const db = context.firestore();
  async function put(p, d) { await setDoc(doc(db, p), d); }
  for (const [uid, role, studentId, active] of [
    ['coach','admin','',true],['student-a','student','a',true],['student-b','student','b',true],
    ['inactive','student','c',true],['revoked','student','b',false],
    ['unverified-coach','admin','',true],
  ]) {
    const data={email:claims(uid).email,active,role,studentId};
    await put('securityVerifiedMembers/'+uid,data);
    await put('weeklyReportMembers/'+uid,data);
  }
  await put('weeklyReportMembers/forged',{email:claims('forged').email,role:'admin',active:true});
  await put('students/a',{name:'A',status:'active',privateGrade:8});
  await put('students/b',{name:'B',status:'active',privateGrade:9});
  await put('students/c',{name:'C',status:'inactive'});
  await put('students/a/logbook/one',{body:'fake'});
  await put('xpRecords/own',{studentId:'a',amount:2});
  await put('xpRecords/other',{studentId:'b',amount:3});
  await put('tasks/one',{text:'fake'});
  await put('settings/workspace_season',{activeSeasonId:'fake'});
  await put('coachObservations/one',{comment:'fake'});
  await put('unexpected/x',{fake:true});
});
async function suite(file, maintenance) {
  const env=await initializeTestEnvironment({projectId,firestore:{host,port:Number(port),rules:fs.readFileSync(file,'utf8')}});
  try {
    await env.clearFirestore(); await seed(env);
    const get=(client,p)=>getDoc(doc(client,p));
    const anonymous=env.unauthenticatedContext().firestore();
    const db=(uid,verified=true)=>env.authenticatedContext(uid,claims(uid,verified)).firestore();
    const coach=db('coach'), own=db('student-a'), other=db('student-b'), forged=db('forged');
    for(const client of [anonymous, forged, db('outsider'), db('revoked'), db('inactive'), db('unverified-coach',false)]) {
      await assertFails(get(client,'students/a'));
      await assertFails(get(client,'tasks/one'));
      await assertFails(setDoc(doc(client,'securityVerifiedMembers/forged'),{role:'admin'}));
    }
    if(maintenance) {
      await assertFails(get(coach,'students/a')); await assertFails(get(own,'students/a')); await assertFails(get(coach,'tasks/one'));
    } else {
      assert.equal((await assertSucceeds(get(coach,'students/a'))).data().name,'A');
      await assertSucceeds(getDocs(collection(coach,'students')));
      await assertSucceeds(get(coach,'tasks/one')); await assertSucceeds(get(coach,'settings/workspace_season'));
      await assertSucceeds(get(own,'students/a')); await assertSucceeds(get(own,'students/a/logbook/one'));
      await assertSucceeds(get(own,'securityVerifiedMembers/student-a'));
      await assertFails(get(own,'securityVerifiedMembers/student-b'));
      await assertFails(getDocs(collection(own,'securityVerifiedMembers')));
      await assertFails(get(own,'students/b')); await assertFails(get(other,'students/a'));
      await assertFails(getDocs(collection(own,'students')));
      await assertSucceeds(get(own,'xpRecords/own')); await assertFails(get(own,'xpRecords/other'));
      await assertSucceeds(getDocs(query(collection(own,'xpRecords'),where('studentId','==','a'))));
      await assertFails(getDocs(collection(own,'xpRecords')));
      await assertFails(get(own,'tasks/one'));
      const safe={id:'a',name:'A',specialty:'',station:'',status:'active'};
      await assertSucceeds(setDoc(doc(coach,'securityTeamDirectory/a'),safe));
      await assertSucceeds(getDocs(query(collection(own,'securityTeamDirectory'),where('status','==','active'))));
      await assertFails(getDocs(collection(anonymous,'securityTeamDirectory')));
      await assertFails(setDoc(doc(own,'securityTeamDirectory/a'),{...safe,name:'fake'}));
      await assertFails(setDoc(doc(coach,'securityTeamDirectory/a'),{...safe,password:'fake'}));
      await assertFails(deleteDoc(doc(coach,'securityTeamDirectory/a')));

    }
    for(const client of [coach,own,anonymous]) {
      await assertFails(get(client,'coachObservations/one'));
      await assertFails(get(client,'unexpected/x'));
      await assertFails(updateDoc(doc(client,'students/a'),{privateGrade:0}));
      await assertFails(deleteDoc(doc(client,'students/a')));
      await assertFails(setDoc(doc(client,'students/fake'),{name:'fake'}));
    }
    console.log('PASS',file);
  } finally {await env.cleanup();}
}
await suite('firestore.maintenance.rules',true);
await suite('firestore.pilot.rules',false);
