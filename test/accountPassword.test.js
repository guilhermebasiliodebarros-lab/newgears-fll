import assert from 'node:assert/strict';
import { configureAccountPassword, readAccountAccess, confirmAccountGoogle } from '../src/services/accountPassword.js';

export async function runAccountPasswordTests(){
 const account={uid:'fake-coach',email:'coach@example.invalid',emailVerified:true,providerData:[{providerId:'google.com'},{providerId:'password'}]};
 const auth={currentUser:account};let updates=0,links=0,reauths=0,checks=0,claims=0,alias='fake.gui',password='fixture-original-password',recent=true,forceGatewayFailure=false,failVerification=false;
 const operations={
  current:a=>a.currentUser,
  reload:async()=>{},
  updatePassword:async(a,p)=>{assert.equal(a.uid,'fake-coach');if(!recent)throw Object.assign(Error('recent login'),{code:'auth/requires-recent-login'});updates++;password=p;},
  linkPassword:async(a,p)=>{links++;a.providerData.push({providerId:'password'});a.emailVerified=!failVerification;password=p;},
  checkPassword:async(a,p)=>{checks++;assert.equal(a.uid,'fake-coach');if(p!==password)throw Object.assign(Error('invalid'),{code:'auth/invalid-credential'});},
  reauthenticateGoogle:async a=>{assert.equal(a.uid,'fake-coach');reauths++;recent=true;},
  confirmEmail:async a=>{assert.equal(a.emailVerified,false);},
  usernameAccess:async(action,fields,user)=>{
   if(action==='my'){assert.equal(user.uid,'fake-coach');assert.equal(user.emailVerified,true);return {username:alias};}
   if(action==='claim'){assert.equal(user.uid,'fake-coach');claims++;alias=fields.username;return {username:alias};}
   if(action==='login'){assert.equal(fields.username,alias);assert.equal(fields.password,password);if(forceGatewayFailure)throw Object.assign(Error('wrong'),{status:401});return {email:account.email};}
   assert.fail(action);
  },
 };
 const options={auth,account,operations,password:'fixture-new-password',confirmPassword:'fixture-new-password'};
 assert.deepEqual(await readAccountAccess(options),{username:'fake.gui',hasPassword:true,hasGoogle:true});
 assert.deepEqual(await configureAccountPassword(options),{status:'verified',username:'fake.gui',changed:true});
 assert.equal(updates,1);assert.equal(checks,1);assert.equal(links,0);assert.equal(auth.currentUser,account);
 assert.deepEqual(await configureAccountPassword({...options,mode:'test'}),{status:'verified',username:'fake.gui',changed:false});
 assert.equal(updates,1);
 await assert.rejects(()=>configureAccountPassword({...options,confirmPassword:'mismatch'}),/iguais/);
 await assert.rejects(()=>configureAccountPassword({...options,mode:'test',password:'wrong'}),/invalid/);
 recent=false;assert.deepEqual(await configureAccountPassword(options),{status:'reauth-required'});assert.equal(updates,1);
 await confirmAccountGoogle(options);assert.equal(reauths,1);
 forceGatewayFailure=true;const incomplete=await configureAccountPassword(options);assert.equal(incomplete.status,'changed-unverified');assert.equal(incomplete.username,'fake.gui');forceGatewayFailure=false;
 // User without password and with verification reset never reaches alias claim or password-gateway test.
 account.providerData=[{providerId:'google.com'}];failVerification=true;
 assert.deepEqual(await configureAccountPassword(options),{status:'verification-required',sent:true});assert.equal(links,1);
 await assert.rejects(()=>configureAccountPassword(options),/Confirme/);
 account.emailVerified=true;account.providerData=[{providerId:'google.com'}];failVerification=false;alias='';
 assert.deepEqual(await configureAccountPassword({...options,username:'New.Gui'}),{status:'verified',changed:true,username:'new.gui'});assert.equal(claims,1);
 auth.currentUser={uid:'another-user'};
 await assert.rejects(()=>configureAccountPassword(options),/sessão mudou/);
}
