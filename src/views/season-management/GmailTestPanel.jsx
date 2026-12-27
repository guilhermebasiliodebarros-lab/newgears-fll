import { useState, useRef } from 'react';
import { MailCheck, Send } from 'lucide-react';
import { ActionButton } from './ManagementControls';
import { useManagementResource } from './useManagementResource';

const subject='[TESTE] New Gears · Avisos 2027';
const message='Esta é uma mensagem fictícia de teste do envio de avisos da New Gears. Nenhum dado de aluno foi utilizado.';
export default function GmailTestPanel({api}){
  const resource=useManagementResource(api,{section:'gmail-status'},Boolean(api));
  const [result,setResult]=useState(null), [busy,setBusy]=useState(false);
  const receipt=useRef('');
  async function send(){
    if(busy||result?.status==='submitted'||result?.status==='uncertain')return;
    if(!receipt.current)receipt.current=crypto.randomUUID();
    setBusy(true);
    try{setResult(await api.write({action:'gmail-test',requestId:receipt.current}));}
    catch(error){setResult({error:error.message});}
    finally{setBusy(false);}
  }
  return <section className="smg-panel" aria-label="Teste de entrega de e-mail">
    <h2><MailCheck size={23}/> Testar avisos pelo Gmail</h2>
    <p className="smg-muted">Somente sua própria conta receberá este teste fictício.</p>
    {resource.loading&&<p role="status">Verificando o Gmail…</p>}
    {resource.error&&<p role="alert">{resource.error}</p>}
    {resource.data?.error&&<p role="alert">{resource.data.error}</p>}
    {resource.data?.configured?<><p>Remetente e destinatário de teste: <strong>{resource.data.recipient}</strong></p>
      <div className="smg-notebox"><strong>{subject}</strong><p>{message}</p><p>https://codex-firebase-auth-preview.newgears-fll.pages.dev/</p></div>
      <ActionButton primary onClick={send} disabled={busy||result?.status==='submitted'||result?.status==='uncertain'}><Send size={16}/>{busy?'Enviando…':'Enviar teste para meu Gmail'}</ActionButton>
    </>:<><p className="smg-text-warn">A integração gratuita do Gmail ainda está aguardando ativação.</p><button className="smg-link" onClick={resource.refresh}>Verificar novamente</button></>}
    {result?.status==='submitted'&&<p role="status" className="smg-text-good">O Gmail aceitou o teste. Confira sua caixa de entrada.</p>}
    {result?.status==='uncertain'&&<p role="status" className="smg-text-warn">Envio não confirmado. Confira sua caixa de entrada antes de repetir.</p>}
    {result?.status==='quota'&&<p role="status" className="smg-text-warn">Cota de envio gratuita atingida. Aguarde a renovação.</p>}
    {result?.error&&<p role="alert">{result.error}</p>}
  </section>;
}
