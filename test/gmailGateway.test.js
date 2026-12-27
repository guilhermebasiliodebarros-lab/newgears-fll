import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { firestoreValue } from '../server/reports/firebase.js';
import { handleGmailGateway } from '../server/management/gmailGateway.js';

export async function runGmailGatewayTests(){
 const source=fs.readFileSync(new URL('../scripts/gmail/Code.gs',import.meta.url),'utf8');
 const today='2027-02-17', token='fake.signed.token', season='fake-season', student='fake-student';
 const owner='coach@example.invalid';
 const path='seasonManagement/'+season;
 const membership={name:'Fake Teacher',email:owner,active:true,role:'admin',studentId:''};
 const records={
  'weeklyReportMembers/coach':membership,
  'securityVerifiedMembers/coach':membership,
  'settings/workspace_season':{activeSeasonId:season,managementProfile:{seasonId:season,version:1,startDate:'2027-02-01'}},
  [path]:{emailEnabled:true,coachEmail:owner,managementEmails:['school@example.invalid']},
  [path+'/members/'+student]:{email:'student@example.invalid',occurrences:[{id:'one',status:'confirmed',date:today,facts:'PRIVATE FACT NEVER SEND',studentName:'PRIVATE NAME'}],cases:[]},
 };
 const sent=[], properties=new Map();let quota=100, verified=true, failAfter=Infinity;
 const docResponse=(code,value)=>({getResponseCode:()=>code,getContentText:()=>JSON.stringify(value)});
 const sandbox={
  ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({value,setMimeType(){return this}})},
  PropertiesService:{getScriptProperties:()=>({getProperty:key=>properties.get(key)||null,setProperty:(key,value)=>properties.set(key,value)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  Session:{getEffectiveUser:()=>({getEmail:()=>owner})},
  Utilities:{formatDate:()=>today,DigestAlgorithm:{SHA_256:'sha256'},Charset:{UTF_8:'utf8'},computeDigest:(_alg,value)=>[...createHash('sha256').update(value).digest()]},
  MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:message=>{if(sent.length>=failAfter)throw Error('fake failure');sent.push(message)}},
  UrlFetchApp:{fetch:(url,options)=>{
    if(url.includes('identitytoolkit.googleapis.com')){
      assert.equal(JSON.parse(options.payload).idToken,token);
      return docResponse(200,{users:[{localId:'coach',email:owner,emailVerified:verified}]});
    }
    assert.equal(options.headers.Authorization,'Bearer '+token);
    const name=url.split('/documents/')[1]?.split('/').map(decodeURIComponent).join('/');
    const d=records[name];
    return d?docResponse(200,{fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,firestoreValue(v)]))}):docResponse(404,{});
  }},
 };
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 const call=input=>JSON.parse(sandbox.doPost({postData:{contents:JSON.stringify({token,...input})}}).value);
 assert.equal(call({action:'status'}).configured,true);
 verified=false;assert.equal(call({action:'status'}).status,403);verified=true;
 records['securityVerifiedMembers/coach']={...membership,role:'student'};
 assert.equal(call({action:'status'}).status,403);
 records['securityVerifiedMembers/coach']=membership;
 assert.equal(call({action:'test',requestId:'test-1',recipient:'random@example.invalid'}).status,400);
 assert.equal(sent.length,0);
 assert.equal(call({action:'dispatch',season,studentId:student,occurrenceId:'absent'}).status,409);
 const input={action:'dispatch',season,studentId:student,occurrenceId:'one'};
 records[path].emailEnabled=false;assert.equal(call(input).status,'disabled');records[path].emailEnabled=true;
 quota=1;assert.equal(call(input).status,'quota');quota=100;
 assert.equal(call(input).status,'submitted');
 assert.deepEqual(sent.map(x=>x.to).sort(),[owner,'school@example.invalid','student@example.invalid'].sort());
 assert.equal(sent.length,3);
 for(const m of sent)assert.doesNotMatch(m.body,/PRIVATE|fake-student|school@example\.invalid|student@example\.invalid/);
 assert.equal(call(input).status,'submitted');assert.equal(sent.length,3);
 assert.equal(call({action:'test',requestId:'test-1'}).status,'submitted');assert.equal(sent.at(-1).to,owner);
 assert.match(sent.at(-1).body,/Nenhum dado de aluno/);
 assert.equal(call({action:'test',requestId:'test-1'}).status,'submitted');assert.equal(sent.length,4);
 failAfter=4;assert.equal(call({action:'test',requestId:'test-2'}).status,'uncertain');failAfter=Infinity;
 assert.equal(call({action:'test',requestId:'test-2'}).status,'uncertain');assert.equal(sent.length,4);
 assert.equal(call({action:'test',requestId:'test-3',testRecipient:'not an email'}).status,400);
 assert.equal(call({action:'test',requestId:'test-3',testRecipient:'friend@example.invalid'}).sentCount,2);
 assert.deepEqual(sent.slice(-2).map(x=>x.to),[owner,'friend@example.invalid']);
 assert.equal(sent.at(-1).body,sent.at(-2).body);
 assert.equal(call({action:'test',requestId:'test-3',testRecipient:'different@example.invalid'}).sentCount,2);
 assert.equal(sent.length,6);

 const base='https://preview.example.invalid/api/team-management/gmail';
 const gateway='https://script.google.com/macros/s/fake_deployment/exec';
 const request=(body,origin='https://preview.example.invalid')=>new Request(base,{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 let upstreamCalls=0;
 const fetcher=async(url,options)=>{
   upstreamCalls++;
   if(url===gateway){assert.equal(JSON.parse(options.body).token,token);return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/macros/echo?fake=1'}});}
   assert.equal(options.method,'GET');assert.equal(options.redirect,'manual');assert.equal(options.body,undefined);assert.equal(options.headers,undefined);return Response.json({ok:true,configured:true,recipient:owner,quota:50});
 };
 assert.equal((await handleGmailGateway(request({action:'status'},'https://evil.invalid'),{GMAIL_GATEWAY_URL:gateway},{fetcher})).status,403);
 assert.equal((await handleGmailGateway(request({action:'dispatch',season,studentId:student,occurrenceId:'one',recipient:'evil@example.invalid'}),{GMAIL_GATEWAY_URL:gateway},{fetcher})).status,400);
 assert.equal((await (await handleGmailGateway(request({action:'status'}),{GMAIL_GATEWAY_URL:'https://evil.invalid'},{fetcher})).json()).configured,false);
 assert.equal((await handleGmailGateway(request({action:'test',requestId:'test-1',testRecipient:'bad,recipient@example.invalid'}),{GMAIL_GATEWAY_URL:gateway},{fetcher})).status,400);
 assert.equal(upstreamCalls,0);
 assert.equal((await (await handleGmailGateway(request({action:'status'}),{GMAIL_GATEWAY_URL:gateway},{fetcher})).json()).configured,true);
 assert.equal(upstreamCalls,2);
}
