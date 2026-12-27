import assert from 'node:assert/strict';
import { activateUsername } from '../src/services/usernameActivation.js';
export async function runUsernameActivationTests(){
  const account={uid:'coach-fake',email:'coach@example.invalid',emailVerified:true,providerData:[{providerId:'google.com'}]};
  let link=0,refresh=0,send=0,claim=0,linkedUI=0;
  const options={
    account,username:'coach.fake',password:'only-fake-test-password',
    isCurrentAccount:acting=>acting===account,
    linkPassword:async acting=>{link++;acting.providerData.push({providerId:'password'});acting.emailVerified=false;},
    refreshAccount:async()=>{refresh++;},
    sendConfirmation:async()=>{send++;},
    claim:async(acting,alias)=>{claim++;assert.equal(acting.emailVerified,true);return {username:alias};},
    onPasswordLinked:()=>linkedUI++,
  };
  assert.deepEqual(await activateUsername(options),{status:'verification-required',sent:true});
  assert.equal(link,1);assert.equal(send,1);assert.equal(claim,0);assert.equal(linkedUI,1);
  assert.deepEqual(await activateUsername(options),{status:'verification-required',sent:false});
  assert.equal(send,1);assert.equal(claim,0);
  account.emailVerified=true;
  assert.deepEqual(await activateUsername({...options,password:''}),{status:'claimed',username:'coach.fake'});
  assert.equal(link,1);assert.equal(claim,1);assert.equal(refresh,2);
  const second={...account,providerData:[{providerId:'google.com'}]};
  assert.deepEqual(await activateUsername({...options,account:second,isCurrentAccount:a=>a===second,sendConfirmation:async()=>{throw Error('offline');}}),{status:'verification-required',sent:false});
  assert.equal(claim,1);
  await assert.rejects(()=>activateUsername({...options,isCurrentAccount:()=>false}),/sessão mudou/);
  account.emailVerified=true;
  await assert.rejects(()=>activateUsername({...options,claim:async()=>{throw Object.assign(Error('unauthorized'),{status:401});}}),/nova sessão/);
}
