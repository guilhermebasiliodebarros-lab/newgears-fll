import assert from 'node:assert/strict';
import {createFamilyCredentials,familyAccessDigest,familyLink,validFamilySecret,validFamilyCode,normalizeFamilyCode} from '../src/utils/guardianCapability.js';
export async function runGuardianCapabilityTests(){
 const a=createFamilyCredentials(), b=createFamilyCredentials();
 assert.ok(validFamilySecret(a.secret));assert.ok(validFamilyCode(a.code));
 assert.notEqual(a.secret,b.secret);
 const digest=await familyAccessDigest(a.secret,a.code);
 assert.match(digest,/^[a-f0-9]{64}$/);
 assert.equal(await familyAccessDigest(a.secret,a.code.toLowerCase()),digest);
 assert.notEqual(await familyAccessDigest(b.secret,a.code),digest);
 await assert.rejects(familyAccessDigest(a.secret,''));
 const url=new URL(familyLink(a.secret,'https://example.invalid/'));
 assert.equal(url.search,'');assert.equal(url.hash,'#consulta='+a.secret);assert.ok(!url.href.includes(a.code));
 assert.equal(normalizeFamilyCode('abcd-2345'),'ABCD2345');
}
