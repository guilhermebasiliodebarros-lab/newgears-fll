import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(path.resolve(process.env.NEWGEARS_RULES_TOOLING||'.','package.json'));
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,updateDoc,deleteDoc,runTransaction,collection,getDocs,query,where}=require('firebase/firestore');
import {saveCompetitionWorkspace} from '../src/services/competitionWorkspace.js';
import {newCompetitionPlan} from '../src/utils/competition.js';
import {saveTrajectory,deleteTrajectory} from '../src/services/robotTrajectories.js';
import {newTrajectory} from '../src/utils/robotTrajectory.js';
import {saveGiroMaterial} from '../src/services/giroKnowledge.js';
import {saveGiroFeedback,reviewGiroFeedback} from '../src/services/giroFeedback.js';
if(!process.env.FIRESTORE_EMULATOR_HOST) throw Error('Somente emulador.');
const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
const env=await initializeTestEnvironment({projectId:'demo-newgears-security',firestore:{host,port:Number(port),rules:fs.readFileSync(process.env.NEWGEARS_TEST_RULES || 'firestore.coach-operations.rules','utf8')}});
const seasonId='fake-cycle', user={type:'admin',uid:'coach',name:'Fake Coach'}, store={doc,collection,runTransaction};
try {
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async c=>{
   const db=c.firestore();
   for(const [uid,role,id] of [['coach','admin',''],['a','student','a']]){
     const d={email:uid+'@example.invalid',name:'Fake '+uid,active:true,role,studentId:id};
     await setDoc(doc(db,'securityVerifiedMembers',uid),d); await setDoc(doc(db,'weeklyReportMembers',uid),d);
     if(id)await setDoc(doc(db,'students',id),{name:'Fake student',status:'active',xp:0});
   }
   await setDoc(doc(db,'settings','workspace_season'),{activeSeasonId:seasonId});
 });
 const db=(uid,verified=true)=>env.authenticatedContext(uid,{email:uid+'@example.invalid',email_verified:verified}).firestore();
 const coach=db('coach'),a=db('a'),guest=env.unauthenticatedContext().firestore(),outsider=db('outsider'), unverified=db('coach',false);
 const common={db:coach,seasonId,user,store};
 const plan=newCompetitionPlan(); plan.event.name='Fake event';
 const context={...common,plan,expectedRevision:0,mutationId:'test'};
 const first=await assertSucceeds(saveCompetitionWorkspace(context));
 assert.equal(first.revision,1);
 assert.equal((await saveCompetitionWorkspace(context)).revision,1);
 const second=await assertSucceeds(saveCompetitionWorkspace({...context,plan:{...plan,event:{...plan.event,name:'Fake updated'}},expectedRevision:1,mutationId:'second'}));
 assert.equal(second.revision,2);
 await assert.rejects(saveCompetitionWorkspace({...context,mutationId:'old'}),/mudou/);
 const competition=doc(coach,'competitionWorkspaces',seasonId);
 await assertFails(updateDoc(competition,{revision:4}));
 await assertFails(updateDoc(competition,{revision:3,seasonId:'other'}));
 await assertFails(updateDoc(competition,{revision:3,plan:{...plan,secret:'Fake'}}));
 await assertFails(deleteDoc(competition));
 const route={...newTrajectory(),title:'Fake route',points:[{id:'p1',x:20,y:20,action:'none',note:''},{id:'p2',x:80,y:20,action:'none',note:''}]};
 const routeContext={...common,id:'fake-route',expectedRevision:0,plan:route};
 const r1=await assertSucceeds(saveTrajectory(routeContext));assert.equal(r1.record.revision,1);
 const r2=await assertSucceeds(saveTrajectory({...routeContext,expectedRevision:1,plan:{...route,notes:'Fake update'}}));assert.equal(r2.record.revision,2);
 assert.equal(r2.record.ownerId,'coach');
 await assertFails(updateDoc(doc(coach,'robotTrajectories','fake-route'),{ownerId:'other',revision:3}));
 await assertFails(updateDoc(doc(coach,'robotTrajectories','fake-route'),{revision:3,points:[]}));
 await assertSucceeds(getDocs(query(collection(coach,'robotTrajectories'),where('seasonId','==',seasonId))));
 const material={title:'Fake learning material',category:'general',tags:'test',sourceURL:'',status:'draft',pages:[{number:1,text:'This is fictitious educational text for a local test only.'}]};
 const materialId=await assertSucceeds(saveGiroMaterial({...common,material}));
 const materialRef=doc(coach,'giroKnowledgeMaterials',materialId);
 const draft=(await getDoc(materialRef)).data();
 await assertSucceeds(saveGiroMaterial({...common,id:materialId,expectedUpdatedAt:draft.updatedAt,expectedRevision:draft.revision,material:{...material,status:'published'}}));
 assert.equal((await getDoc(materialRef)).data().status,'published');
 await assertFails(updateDoc(materialRef,{revision:3,pages:[]}));
 await assertFails(deleteDoc(materialRef));
 const feedback={rating:'incorrect',question:'Fake question?',answer:'Fake answer.',note:'Fake note',sources:[]};
 const feedbackId=await assertSucceeds(saveGiroFeedback({...common,ownerId:'coach',id:'fake-feedback',feedback}));
 await assertSucceeds(reviewGiroFeedback({...common,id:feedbackId,correction:'Fake correction'}));
 const feedbackRef=doc(coach,'giroAnswerFeedback',feedbackId);
 assert.equal((await getDoc(feedbackRef)).data().status,'reviewed');
 await assertFails(updateDoc(feedbackRef,{status:'open'}));
 for(const actor of [a,guest,outsider,unverified]){
   for(const [col,id] of [['competitionWorkspaces',seasonId],['robotTrajectories','fake-route'],['giroKnowledgeMaterials',materialId],['giroAnswerFeedback',feedbackId]]){
     await assertFails(getDoc(doc(actor,col,id)));
     await assertFails(setDoc(doc(actor,col,'forged'),{seasonId,ownerId:'coach'}));
     await assertFails(updateDoc(doc(actor,col,id),{seasonId:'other'}));
   }
 }
 await assertFails(setDoc(doc(coach,'giroAiUsage','coach'),{count:0}));
 await assertSucceeds(updateDoc(doc(coach,'settings','workspace_season'),{transitionLock:{startedAt:'fake'}}));
 await assertFails(updateDoc(competition,{revision:3}));
 await assertFails(updateDoc(doc(coach,'robotTrajectories','fake-route'),{revision:3}));
 await assertSucceeds(updateDoc(doc(coach,'settings','workspace_season'),{transitionLock:null}));
 await assertSucceeds(deleteTrajectory({...routeContext,expectedRevision:2}));
 console.log('PASS coach planning: competition, robot plans, Giro knowledge and feedback, version conflicts, season lock and private access.');
}finally{await env.cleanup();}
