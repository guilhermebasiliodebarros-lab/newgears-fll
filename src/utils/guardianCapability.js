const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const validFamilySecret=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
export const validFamilyDigest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const normalizeFamilyCode=value=>String(value||'').toUpperCase().replace(/[ -]/g,'');
export const validFamilyCode=value=>typeof value==='string'&&/^[A-HJ-NP-Z2-9]{8}$/.test(value);
export function createFamilyCredentials(){
 const secret=hex(crypto.getRandomValues(new Uint8Array(20)));
 const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>alphabet[b%32]).join('');
 return {secret,code};
}
export async function familyAccessDigest(secret,input){
 const code=normalizeFamilyCode(input);
 if(!validFamilySecret(secret)||!validFamilyCode(code))throw Error('Confira o link e o código informado pelo técnico.');
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('newgears-family-v1:'+secret+':'+code))));
}
export function familyLink(secret,origin){
 if(!validFamilySecret(secret))throw Error('Link inválido.');
 return new URL('/#consulta='+secret,origin).href;
}
