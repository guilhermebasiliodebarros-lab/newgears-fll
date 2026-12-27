export function createGmailAlerts(getAccount, fetcher=fetch) {
  return async input => {
    const account=getAccount();
    if(!account)throw new Error('Entre no painel com sua conta autenticada.');
    const response=await fetcher('/api/team-management/gmail',{
      method:'POST',cache:'no-store',credentials:'same-origin',redirect:'error',
      headers:{Authorization:'Bearer '+await account.getIdToken(),'Content-Type':'application/json'},
      body:JSON.stringify(input),
    });
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(body.error||'O serviço de avisos não respondeu.');
    return body;
  };
}
