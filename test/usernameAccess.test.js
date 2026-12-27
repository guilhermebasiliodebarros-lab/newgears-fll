import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleUsernameAccess } from '../server/management/usernameAccess.js';
import { firestoreValue } from '../server/reports/firebase.js';
import { validUsername, readLoginValues } from '../src/services/usernameAccess.js';

const sqlite=new DatabaseSync(':memory:');
sqlite.exec(fs.readFileSync(new URL('../server/management/migrations/username.sql',import.meta.url),'utf8'));
const db={prepare(sql){const statement=sqlite.prepare(sql);return {async first(){return statement.get()||null;},bind(...params){return {
  async first(){return statement.get(...params)||null;},
  async run(){return statement.run(...params);}
};}};}};
// Node sqlite positional params require anonymous placeholders rather than ?N.
const rawPrepare=db.prepare.bind(db);
db.prepare=sql=>rawPrepare(sql.replace(/\?\d/g,'?'));
const secret=Buffer.alloc(32,17).toString('base64');
const env={USERNAME_DB:db,VITE_API_KEY:'demo-web',USERNAME_ALIAS_KEY:secret};
const user={
 coach:{uid:'coach',email:'coach@example.invalid',emailVerified:true,password:'secret-1234'},
 student:{uid:'student',email:'student@example.invalid',emailVerified:true,password:'student-1234'},
 outsider:{uid:'outsider',email:'outsider@example.invalid',emailVerified:true,password:'outsider-1234'},
 unverified:{uid:'unverified',email:'unverified@example.invalid',emailVerified:false,password:'x'},
};
const member={active:true,role:'admin',email:user.coach.email,name:'Fake Coach',studentId:''};
const docs={'securityVerifiedMembers/coach':member,'weeklyReportMembers/coach':member,
 'studentEnrollmentRequests/student':{uid:'student',email:user.student.email,status:'pending'}};
const verify=async token=>{const account=user[token.split('.')[1]];if(!account)throw Error('invalid');return {sub:account.uid,email:account.email,email_verified:account.emailVerified,auth_time:1000};};
let forceProviderFailure=null;
const fetcher=async(url,config)=>{
 if(url.includes('accounts:lookup')){
   const token=JSON.parse(config.body).idToken;
   const a=user[token.split('.')[1]];return a?Response.json({users:[{localId:a.uid,email:a.email,emailVerified:a.emailVerified,validSince:'0'}]}):new Response(null,{status:401});
 }
 if(url.includes('accounts:signInWithPassword')){
   if(forceProviderFailure)return Response.json({error:{message:forceProviderFailure.code}},{status:forceProviderFailure.status});
   const {email,password}=JSON.parse(config.body);
   const a=Object.values(user).find(x=>x.email===email&&x.password===password);
   return a?Response.json({localId:a.uid,email:a.email,idToken:'discard-me',refreshToken:'discard-me'}):Response.json({error:{message:'INVALID_LOGIN_CREDENTIALS'}},{status:400});
 }
 const path=url.split('/documents/')[1];
 const d=docs[path];
 return d?Response.json({name:'projects/demo/databases/default/documents/'+path,fields:Object.fromEntries(Object.entries(d).map(([k,v])=>[k,firestoreValue(v)]))}):new Response(null,{status:404});
};
const fixtures={fetcher,verify,now:()=>3000000};
const call=async(body,actor='',origin='https://newgears.test',ip='192.0.2.1',cfg=env)=>{
 const request=new Request('https://newgears.test/api/team-management/username',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':ip,...(actor?{Authorization:'Bearer fake.'+actor+'.token'}:{})},body:JSON.stringify(body)});
 const r=await handleUsernameAccess(request,cfg,fixtures);
 return {status:r.status,data:await r.json()};
};
assert.deepEqual((await call({action:'status'})).data,{configured:true,signupOpen:false});
assert.equal((await call({action:'openRegistration'},'outsider')).status,403);
assert.equal((await call({action:'openRegistration'},'coach')).status,403);
docs['settings/workspace_season']={studentProjectionVersion:1,activeSeasonId:'season-2027'};
assert.equal((await call({action:'openRegistration'},'coach')).data.signupOpen,true);
assert.equal((await call({action:'status'})).data.signupOpen,true);
assert.equal((await call({action:'closeRegistration'},'coach')).data.signupOpen,false);
assert.equal((await call({action:'status'})).data.signupOpen,false);
assert.equal((await call({action:'status'},'','https://evil.invalid')).status,403);
assert.equal((await call({action:'status'},'','https://newgears.test','192.0.2.1',{})).status,503);
assert.equal((await call({action:'claim',username:'prof.gui'})).status,401);
assert.equal((await call({action:'claim',username:'prof.gui'},'unverified')).status,401);
assert.equal((await call({action:'claim',username:'prof.gui'},'outsider')).status,403);
assert.equal((await call({action:'claim',username:'prof.gui'},'coach')).status,200);
assert.equal((await call({action:'my'},'coach')).data.username,'prof.gui');
assert.equal((await call({action:'my'},'student')).data.username,null);
assert.equal((await call({action:'claim',username:'PROF.GUI'},'student')).status,409);
assert.equal((await call({action:'claim',username:'aluna-01'},'student')).status,200);
assert.equal((await call({action:'claim',username:'aluna-02'},'student')).status,409);
assert.equal((await call({action:'claim',username:'aluna-01'},'student')).status,200);
const ciphertext=sqlite.prepare('select * from login_aliases where username=?').get('prof.gui');
assert.ok(!JSON.stringify(ciphertext).includes(user.coach.email));
assert.ok(!JSON.stringify(ciphertext).includes(user.coach.password));
const bad=await call({action:'login',username:'prof.gui',password:'wrong'});
const unknown=await call({action:'login',username:'unknown',password:'wrong'});
assert.deepEqual(bad,unknown);
assert.equal(bad.status,401);
assert.deepEqual((await call({action:'login',username:'PROF.GUI',password:user.coach.password})),{status:200,data:{email:user.coach.email}});
assert.equal((await call({action:'login',username:'aluna-01',password:user.coach.password})).status,401);
for(const failure of [{status:403,code:'API_KEY_INVALID'},{status:503,code:'UNAVAILABLE'},{status:400,code:'OPERATION_NOT_ALLOWED'}]){
 forceProviderFailure=failure;
 const known=await call({action:'login',username:'prof.gui',password:'fake'},'','https://newgears.test','192.0.2.10');
 const unknown=await call({action:'login',username:'unknown',password:'fake'},'','https://newgears.test','192.0.2.11');
 assert.deepEqual(known,unknown);assert.equal(known.status,503);
}
forceProviderFailure=null;
// Same verified UID can repair a stale encrypted alias only after an authorized direct sign-in.
sqlite.prepare('UPDATE login_aliases SET email_cipher=? WHERE username=?').run('broken-envelope','prof.gui');
assert.equal((await call({action:'my'},'coach')).data.username,'prof.gui');
assert.equal((await call({action:'login',username:'prof.gui',password:user.coach.password},'','https://newgears.test','192.0.2.16')).status,200);
assert.equal((await call({action:'my'},'outsider')).data.username,null);
assert.deepEqual(await call({action:'login',username:'aluna-01',password:user.student.password}),{status:200,data:{email:user.student.email}});
assert.equal((await call({action:'login',username:'prof.gui',password:user.coach.password,email:'evil@example.invalid'})).status,400);
for(let i=0;i<10;i++)assert.equal((await call({action:'login',username:'prof.gui',password:'wrong'},'','https://newgears.test','192.0.2.5')).status,401);
assert.equal((await call({action:'login',username:'prof.gui',password:'wrong'},'','https://newgears.test','192.0.2.5')).status,429);
assert.equal((await call({action:'login',username:'prof.gui',password:user.coach.password},'','https://newgears.test','192.0.2.6')).status,200);
const input=new FormData();input.set('username','  GuI.New-Gears  ');input.set('password',' fake Password  ');
assert.deepEqual(readLoginValues(input),{username:'gui.new-gears',email:'',password:' fake Password  '});
const recovery=new FormData();recovery.set('email','Fake@Example.invalid');recovery.set('password','fake only');
assert.deepEqual(readLoginValues(recovery),{username:'',email:'fake@example.invalid',password:'fake only'});
assert.ok(validUsername('Gui.New-Gears'));assert.equal(validUsername('a..b'),false);assert.equal(validUsername('pessoa@empresa.com'),false);
sqlite.close();
console.log('Username access: tested unique aliases, verified ACL and pending request, invalid actors, ciphertext, correct/wrong password, generic errors, rate limits, CORS and no token leak.');
