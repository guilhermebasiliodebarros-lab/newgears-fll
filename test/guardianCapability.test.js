import assert from 'node:assert/strict';
import {createFamilyCredentials,familyAccessDigest,familyLink,validFamilySecret} from '../src/utils/guardianCapability.js';
export async function runGuardianCapabilityTests(){
 const a=createFamilyCredentials(), b=createFamilyCredentials();
 assert.ok(validFamilySecret(a.secret));assert.equal(a.secret.length,64);
 assert.notEqual(a.secret,b.secret);
 const digest=await familyAccessDigest(a.secret);
 assert.match(digest,/^[a-f0-9]{64}$/);
 assert.notEqual(digest,a.secret);
 assert.equal(await familyAccessDigest(a.secret),digest);
 assert.notEqual(await familyAccessDigest(b.secret),digest);
 await assert.rejects(familyAccessDigest(''));
 await assert.rejects(familyAccessDigest('a'.repeat(40)));
 const url=new URL(familyLink(a.secret,'https://example.invalid/'));
 assert.equal(url.search,'');assert.equal(url.hash,'#consulta='+a.secret);
 assert.equal(Object.keys(a).join(','),'secret');
}
