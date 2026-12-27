const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const validFamilySecret=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export const validFamilyDigest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
export function createFamilyCredentials(){
 return {secret:hex(crypto.getRandomValues(new Uint8Array(32)))};
}
export async function familyAccessDigest(secret){
 if(!validFamilySecret(secret))throw Error('Link inválido.');
 return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('newgears-family-link-v2:'+secret))));
}
export function familyLink(secret,origin){
 if(!validFamilySecret(secret))throw Error('Link inválido.');
 return new URL('/#consulta='+secret,origin).href;
}
