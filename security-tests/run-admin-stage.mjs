import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,deleteDoc,collection,getDocs,runTransaction,deleteField,getDocFromServer,getDocsFromServer,query,where}=require('firebase/firestore');
if(!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Emulador somente.');
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const env=await initializeTestEnvironment({projectId:'demo-newgears-security',firestore:{host,port:Number(port),rules:fs.readFileSync('firestore.admin-stage.rules','utf8')}});
try{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
  for(const [uid,role,id] of [['coach','admin',''],['a','student','a'],['b','student','b']]){
   const m={email:uid+'@example.invalid',name:'Fake '+uid,active:true,role,studentId:id};
   await setDoc(doc(c.firestore(),'securityVerifiedMembers',uid),m);
   await setDoc(doc(c.firestore(),'weeklyReportMembers',uid),m);
   if(id)await setDoc(doc(c.firestore(),'students',id),{name:id,xp:0,status:'active',privateGrade:8});
  }
  await setDoc(doc(c.firestore(),'weeklyReportMembers','forged'),{email:'forged@example.invalid',active:true,role:'admin',studentId:''});
  await setDoc(doc(c.firestore(),'settings','workspace_season'),{activeSeasonId:'fake',managementProfile:{version:1,seasonId:'fake',startDate:'',startDatePending:true}});
 });
 const db=(uid,email_verified=true)=>env.authenticatedContext(uid,{email:uid+'@example.invalid',email_verified}).firestore();
 const coach=db('coach'),a=db('a'),b=db('b'),outsider=db('forged'),unverified=db('coach',false),plain=env.unauthenticatedContext().firestore();
 for(const col of ['tasks','events','attendanceSessions','rotationApplications','robotVersions','attachments','project','teamSeasons']){
    await assertSucceeds(setDoc(doc(coach,col,'fake'),{name:'Fake',seasonId:'fake'}));
    await assertSucceeds(getDoc(doc(coach,col,'fake')));
    for(const user of [a,b,outsider,unverified,plain]) {
      await assertFails(setDoc(doc(user,col,'unauthorized'),{name:'Fake'}));
      await assertFails(getDoc(doc(user,col,'fake')));
    }
 }
 for(const col of ['securityVerifiedMembers','weeklyReportMembers','weeklyReportEmailJobs','coachObservations','seasonManagement','giroAiUsage','randomCollection']){
  await assertFails(setDoc(doc(coach,col,'forged'),{role:'admin'}));
  await assertFails(getDoc(doc(coach,col,'forged')));
 }
 await assertSucceeds(setDoc(doc(coach,'students','new'),{name:'Fake student',xp:0,status:'active'}));
 await assertFails(setDoc(doc(coach,'students','bad'),{name:'Fake',password:'test'}));
 await assertFails(setDoc(doc(coach,'students','bad'),{name:'Fake',xp:100}));
 await assertFails(updateDoc(doc(coach,'students','a'),{password:'bad'}));
 await assertFails(updateDoc(doc(a,'students','a'),{xp:200}));
 await assertFails(getDoc(doc(a,'students','b')));
 await assertFails(getDocs(collection(a,'students')));
 await assertFails(deleteDoc(doc(coach,'students','a')));
 await assertSucceeds(setDoc(doc(coach,'settings','admin_profile'),{name:'Fake Coach'}));
 await assertFails(updateDoc(doc(coach,'settings','admin_profile'),{password:'bad'}));
 await assertFails(setDoc(doc(coach,'settings','automatic_reminders'),{enabled:true}));
 const {adjustStudentXp}=await import('../src/services/studentXp.js');
 const change={studentId:'a',seasonId:'fake',amount:10,operationId:'fake-xp',source:'manual',actor:'Fake coach',user:{type:'admin',uid:'coach'},store:{doc,collection,runTransaction,deleteField}};
 await assertSucceeds(adjustStudentXp({...change,db:coach}));
 await assertSucceeds(adjustStudentXp({...change,db:coach}));
 if((await getDoc(doc(coach,'students','a'))).data().xp!==10)throw Error('Fake XP incorreto');
 await assertFails(adjustStudentXp({...change,db:a,operationId:'forged-xp'}));
 await assertFails(updateDoc(doc(coach,'xpRecords','fake-xp'),{amount:999}));
 const {readSecureCoachXp}=await import('../src/services/secureCoachXp.js');
 const read = (client,uid,emailVerified=true) => readSecureCoachXp({db:client,account:{uid,email:uid+'@example.invalid',emailVerified},seasonId:'fake',selectedId:'a',store:{doc,collection,getDocFromServer,getDocsFromServer,query,where}});
 const data=await read(coach,'coach');
 if(data.xp!==10||data.records.length!==1||data.records[0].id!=='fake-xp'||'privateGrade' in data.ranking[0])throw Error('Projeção XP incorreta no emulador');
 for(const [client,uid,verified] of [[a,'a',true],[outsider,'forged',true],[unverified,'coach',false],[plain,'coach',true]]) {
   let denied=false;try{await read(client,uid,verified);}catch{denied=true;}
   if(!denied)throw Error('A classificação privada foi acessada sem autorização.');
 }

 const d={published:true,projectTitle:'Fake Project',projectDescription:'',projectImpact:'',tournamentName:'',tournamentTarget:'',innovationUrl:'',socialUrl:'',socialLabel:''};
 await assertSucceeds(setDoc(doc(coach,'publicTeamDisplay','current'),d));
 await assertSucceeds(getDoc(doc(plain,'publicTeamDisplay','current')));
 await assertFails(setDoc(doc(coach,'publicTeamDisplay','current'),{...d,students:['a']}));
 await assertFails(updateDoc(doc(plain,'publicTeamDisplay','current'),{projectTitle:'bad'}));
 await assertSucceeds(updateDoc(doc(coach,'publicTeamDisplay','current'),{published:false}));
 await assertFails(getDoc(doc(plain,'publicTeamDisplay','current')));
 console.log('PASS admin stage: verified coach, real XP transaction, fail closed, private data and curated public projection.');
}finally{await env.cleanup();}
