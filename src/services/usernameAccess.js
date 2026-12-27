export const normalizeUsername=value=>String(value||'').trim().toLowerCase();
export const validUsername=value=>/^[a-z0-9][a-z0-9._-]{2,23}$/.test(normalizeUsername(value))&&!/[._-]{2}/.test(normalizeUsername(value));
// Form values are the authoritative submitted values, including browser autofill.
export function readLoginValues(form, activationEmail = '') {
  const values=form instanceof FormData?form:new FormData(form);
  const password=values.get('password');
  return {username:normalizeUsername(values.get('username')),email:values.has('email')?String(values.get('email')||activationEmail).trim().toLowerCase():'',password:typeof password==='string'?password:''};
}
export async function usernameAccess(action,fields={},account=null){
  const token=account?await account.getIdToken(true):null;
  const result=await fetch('/api/team-management/username',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,...fields}),cache:'no-store',redirect:'error'});
  let data;try{data=await result.json();}catch{throw Error('O acesso por usuário está indisponível.');}
  if(!result.ok){const error=Error(data.error||'Não foi possível continuar. Tente novamente.');error.status=result.status;error.serviceCode=data.code;throw error;}
  return data;
}
