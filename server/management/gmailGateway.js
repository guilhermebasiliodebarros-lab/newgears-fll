const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'private, no-store'}});
const allowed={ status:[], test:['requestId','testRecipient'], dispatch:['season','studentId','occurrenceId'], receipt:['season','studentId','occurrenceId'] };
const identifier=value=>typeof value==='string'&&/^[\w-]{1,128}$/.test(value)&&!['__proto__','constructor','prototype'].includes(value);
const validEmail=value=>typeof value==='string'&&value.length<=254&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(value);
function endpoint(value) {
  try{
    const u=new URL(value);
    return u.protocol==='https:'&&u.hostname==='script.google.com'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname)?u:null;
  }catch{return null;}
}
const states=new Set(['submitted','uncertain','quota','disabled','missing-student','not-sent','unconfigured']);
async function forward(fetcher,url,payload){
  let first;
  try { first=await fetcher(url.href,{method:'POST',body:JSON.stringify(payload),headers:{'Content-Type':'application/json'},redirect:'manual',signal:AbortSignal.timeout(25000)}); }
  catch { throw Error('GMAIL_POST'); }
  if(![301,302,303].includes(first.status))return first;
  const next=new URL(first.headers.get('Location')||'',url);
  // Apps Script executes doPost before this ContentService redirect. The
  // second request is a GET, with NO token/authorization/body forwarded.
  if(next.protocol!=='https:'||next.hostname!=='script.googleusercontent.com'||next.username||next.password||next.port||next.pathname!=='/macros/echo')throw Error('GMAIL_REDIRECT');
  try {
    // Cloudflare can reject redirect:'error' before exposing a response.
    // Inspect any further redirects explicitly, never sending the token again.
    let current=next;
    for(let attempt=0;attempt<3;attempt++){
      const out=await fetcher(current.href,{method:'GET',redirect:'manual',signal:AbortSignal.timeout(10000)});
      if(![301,302,303,307,308].includes(out.status))return out;
      current=new URL(out.headers.get('Location')||'',current);
      if(current.protocol!=='https:'||current.hostname!=='script.googleusercontent.com'||current.username||current.password||current.port||current.pathname!=='/macros/echo')throw Error('GMAIL_RESULT_REDIRECT');
    }
    throw Error('GMAIL_RESULT_REDIRECT');
  } catch(error) {
    if(error?.message==='GMAIL_RESULT_REDIRECT')throw error;
    const kind=error?.name==='TimeoutError'||error?.name==='AbortError'?'TIMEOUT':error?.name==='TypeError'?'TYPE':'OTHER';
    throw Error('GMAIL_RESULT_FETCH_'+kind);
  }
}
export async function handleGmailGateway(request, env, {fetcher=fetch}={}){
  const url=new URL(request.url);
  if(request.method!=='POST')return json({error:'Método indisponível.'},405);
  if(request.headers.get('Origin')!==url.origin || !request.headers.get('Content-Type')?.startsWith('application/json'))return json({error:'Abra o painel da equipe para usar os avisos.'},403);
  const token=request.headers.get('Authorization')?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
  if(!token||token.length>10000)return json({error:'Entre pelo acesso autenticado.'},401);
  if(Number(request.headers.get('Content-Length'))>2048)return json({error:'Pedido muito grande.'},413);
  let input;
  try{
    const raw=await request.text();
    if(raw.length>2048)return json({error:'Pedido muito grande.'},413);
    input=JSON.parse(raw);
  }catch{return json({error:'Pedido inválido.'},400);}
  if(!input||typeof input!=='object'||Array.isArray(input)||!Object.hasOwn(allowed,input.action))return json({error:'Ação inválida.'},400);
  const fields=allowed[input.action];
  if(Object.keys(input).some(k=>k!=='action'&&!fields.includes(k))||fields.some(k=>k==='testRecipient'?(input[k]!==undefined&&!validEmail(input[k])):!identifier(input[k])))return json({error:'Pedido de aviso inválido.'},400);
  const target=endpoint(env.GMAIL_GATEWAY_URL);
  if(!target){
    if(input.action==='status')return json({configured:false,provider:'gmail'});
    return json({status:'unconfigured'});
  }
  try{
    const upstream=await forward(fetcher,target,{...input,token});
    if(!upstream.ok)throw Error('GMAIL_HTTP_'+upstream.status);
    let data;try{data=await upstream.json();}catch{throw Error('GMAIL_RESULT_FORMAT');}
    if(data.ok!==true) return json({error:typeof data.error==='string'?data.error.slice(0,180):'O Gmail não autorizou esta solicitação.'},[400,401,403,409,503].includes(data.status)?data.status:503);
    if(input.action==='status'){
      return json({configured:data.configured===true,provider:'gmail',recipient:typeof data.recipient==='string'?data.recipient:'',quota:Number.isFinite(data.quota)?data.quota:0});
    }
    return json({status:states.has(data.status)?data.status:'uncertain',sentCount:Number.isInteger(data.sentCount)?data.sentCount:0,at:typeof data.at==='string'?data.at:''});
  }catch(error){
    if(input.action==='status'){
      const code=/^GMAIL_(?:POST|REDIRECT|RESULT_FETCH_(?:TYPE|TIMEOUT|OTHER)|RESULT_REDIRECT|RESULT_FORMAT|HTTP_[1-5][0-9]{2})$/.test(error?.message)?error.message:'GMAIL_UNKNOWN';
      return json({configured:false,provider:'gmail',error:'Não foi possível verificar o retorno do Gmail ('+code+').'});
    }
    return json({status:'uncertain',sentCount:0});
  }
}
