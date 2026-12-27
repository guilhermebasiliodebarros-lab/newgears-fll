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
  assert.equal(own.levels.autonomy,undefined);
  assert.equal(own.evidence,undefined);
  const historyRef=(identity,revision)=>doc(identity.db,'activityLogs','skill-v1__'+seasonId.length+'_'+seasonId+'__a__'+revision);
  const observation=(await assertSucceeds(getDoc(historyRef(coach,1)))).data();
  assert.equal(observation.skillRevision,1);
  for(const other of [a,b,c,outside,unverified])await assertFails(getDoc(historyRef(other,1)));
  await assertFails(setDoc(historyRef(a,3),{...observation,skillRevision:3}));
  await assertFails(updateDoc(historyRef(coach,1),{skillRecord:{...observation.skillRecord,evidence:'Fabricated evidence'}}));
  await assertSucceeds(getDoc(ref(coach)));
  for(const other of [b,c,outside,unverified])await assertFails(getDoc(ref(other)));
  // The inactive and unverified identities also cannot read their own missing document.
  await assertFails(getDoc(ref(c,'c')));
  await assertFails(getDoc(ref(unverified,'unverified')));
  const legacyLevels=Object.fromEntries(Object.entries(entry.levels).filter(([key])=>key!=='autonomy'));
  const mutation={levels:legacyLevels,strength:entry.strength,nextStep:entry.nextStep,goal:entry.goal,rotation:entry.rotation,studentId:'a',seasonId,revision:2,updatedAt:serverTimestamp()};
  await assertFails(setDoc(ref(a),mutation));
  await assertFails(updateDoc(ref(a),{goal:'Fake forged student goal',revision:2,updatedAt:serverTimestamp()}));
  await assertFails(setDoc(ref(b),mutation));
  await assertFails(deleteDoc(ref(a)));
  await assertFails(setDoc(ref(coach),{...mutation,revision:1}));
  await assertFails(setDoc(ref(coach),{...mutation,levels:{...legacyLevels,code:'ranked'}}));
  await assertFails(setDoc(ref(coach),{...mutation,extra:'unexpected'}));
  await assertFails(setDoc(ref(coach,'c'),{...mutation,studentId:'c',revision:1}));
  await assertFails(setDoc(ref(coach,'a','archived'),{...mutation,seasonId:'archived',revision:1}));
  await assertFails(deleteDoc(ref(coach)));
  assert.equal(await assertSucceeds(saveTeamSkills({...args,record:{...entry,nextStep:'Fake next practice',evidence:'Fake observation',levels:{...entry.levels,autonomy:'learning'}},expectedRevision:1})),2);
  const confirmed=(await assertSucceeds(getDoc(ref(a)))).data();
  assert.equal(confirmed.nextStep,'Fake next practice');
  assert.equal(confirmed.revision,2);
  assert.equal(confirmed.levels.autonomy,undefined);
  assert.equal(confirmed.evidence,undefined);
  const currentObservation=(await assertSucceeds(getDoc(historyRef(coach,2)))).data();
  assert.equal(currentObservation.skillRecord.evidence,'Fake observation');
  assert.equal(currentObservation.skillRecord.levels.autonomy,'learning');
  await assertFails(getDoc(historyRef(a,2)));
  console.log('PASS private skills: coach revision, own-only read, student writes denied, invalid and archived updates denied');
  // Existing coach-only season workspace rule protects the proposed inventory.
  const inventoryRef=identity=>doc(identity.db,'teamSeasons',seasonId,'workspace','inventory');
  const item={title:'Fake inventory fixture',seasonId,revision:1,items:[{id:'fake-motor',name:'Fake motor',quantity:2}]};
  await assertSucceeds(setDoc(inventoryRef(coach),item));
  assert.equal((await assertSucceeds(getDoc(inventoryRef(coach)))).data().items[0].id,'fake-motor');
  for(const identity of [a,b,c,outside,unverified]){
    await assertFails(getDoc(inventoryRef(identity)));
    await assertFails(updateDoc(inventoryRef(identity),{revision:2}));
  }
  console.log('PASS private inventory workspace: coach create/read; students, outsiders and unverified denied');

}
