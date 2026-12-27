// Called only by the demo emulator runner after six fake identities have been seeded.
import assert from 'node:assert/strict';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,serverTimestamp} from 'firebase/firestore';
import {saveTeamSkills} from '../src/services/teamSkills.js';
import {emptySkills} from '../src/utils/teamSkills.js';

export async function testTeamSkillsBoundaries({coach,a,b,c,outside,unverified,coachUser,seasonId,assertSucceeds,assertFails}){
  if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8182'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9099')throw Error('Only the two local demo emulators are permitted.');
  const entry=emptySkills();entry.goal='Fake personal learning goal';entry.levels.code='learning';
  const args={db:coach.db,user:{...coachUser,type:'admin'},studentId:'a',seasonId,record:entry,expectedRevision:0};
  assert.equal(await assertSucceeds(saveTeamSkills(args)),1,'coach can save individual map');
  const ref=(identity,student='a',season=seasonId)=>doc(identity.db,'students',student,'skillDevelopment',season);
  const own=(await assertSucceeds(getDoc(ref(a)))).data();
  assert.equal(own.goal,entry.goal);
  assert.equal(own.revision,1);
  await assertSucceeds(getDoc(ref(coach)));
  for(const other of [b,c,outside,unverified])await assertFails(getDoc(ref(other)));
  // The inactive and unverified identities also cannot read their own missing document.
  await assertFails(getDoc(ref(c,'c')));
  await assertFails(getDoc(ref(unverified,'unverified')));
  const mutation={...entry,studentId:'a',seasonId,revision:2,updatedAt:serverTimestamp()};
  await assertFails(setDoc(ref(a),mutation));
  await assertFails(updateDoc(ref(a),{goal:'Fake forged student goal',revision:2,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(ref(b),mutation));
  await assertFails(deleteDoc(ref(a)));
  await assertFails(setDoc(ref(coach),{...mutation,revision:1}));
  await assertFails(setDoc(ref(coach),{...mutation,levels:{...entry.levels,code:'ranked'}}));
  await assertFails(setDoc(ref(coach),{...mutation,extra:'unexpected'}));
  await assertFails(setDoc(ref(coach,'c'),{...mutation,studentId:'c',revision:1}));
  await assertFails(setDoc(ref(coach,'a','archived'),{...mutation,seasonId:'archived',revision:1}));
  await assertFails(deleteDoc(ref(coach)));
  assert.equal(await assertSucceeds(saveTeamSkills({...args,record:{...entry,nextStep:'Fake next practice'},expectedRevision:1})),2);
  const confirmed=(await assertSucceeds(getDoc(ref(a)))).data();
  assert.equal(confirmed.nextStep,'Fake next practice');
  assert.equal(confirmed.revision,2);
  console.log('PASS private skills: coach revision, own-only read, student writes denied, invalid and archived updates denied');
}
