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
  const [recipient,setRecipient]=useState('');
  const cleanRecipient=recipient.trim();
  const validRecipient=!cleanRecipient||(cleanRecipient.length<=254&&/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(cleanRecipient));
  async function send(){
    if(!validRecipient||busy||result?.status==='submitted'||result?.status==='uncertain')return;
    if(!receipt.current)receipt.current=crypto.randomUUID();
    setBusy(true);
    try{setResult(await api.write({action:'gmail-test',requestId:receipt.current,...(cleanRecipient?{testRecipient:cleanRecipient}:{})}));}
    catch(error){setResult({error:error.message});}
    finally{setBusy(false);}
  }
  return <section className="smg-panel" aria-label="Teste de entrega de e-mail">
    <h2><MailCheck size={23}/> Testar avisos pelo Gmail</h2>
    <p className="smg-muted">Você pode testar sua conta e mais um endereço autorizado, sem salvar contatos da equipe.</p>
    {resource.loading&&<p role="status">Verificando o Gmail…</p>}
    {resource.error&&<p role="alert">{resource.error}</p>}
    {resource.data?.error&&<p role="alert">{resource.data.error}</p>}
    {resource.data?.configured?<><p>Seu Gmail: <strong>{resource.data.recipient}</strong></p>
      <label>Segundo destinatário de teste (opcional)<input type="email" value={recipient} onChange={e=>setRecipient(e.target.value)} maxLength={254} disabled={busy||Boolean(receipt.current)} placeholder="teste@exemplo.com"/></label>
      <p className="smg-muted">Cada endereço recebe uma mensagem individual, sem os dados de alunos.</p>
      <div className="smg-notebox"><strong>{subject}</strong><p>{message}</p></div>
      <ActionButton primary onClick={send} disabled={!validRecipient||busy||result?.status==='submitted'||result?.status==='uncertain'}><Send size={16}/>{busy?'Enviando…':'Enviar teste de entrega'}</ActionButton>
    </>:<><p className="smg-text-warn">A integração gratuita do Gmail ainda está aguardando ativação.</p><button className="smg-link" onClick={resource.refresh}>Verificar novamente</button></>}
    {result?.status==='submitted'&&<p role="status" className="smg-text-good">O Gmail aceitou {result.sentCount} mensagem(ns) de teste. Confira a entrega nos endereços informados.</p>}
    {result?.status==='uncertain'&&<p role="status" className="smg-text-warn">Envio não confirmado. Confira sua caixa de entrada antes de repetir.</p>}
    {result?.status==='quota'&&<p role="status" className="smg-text-warn">Cota de envio gratuita atingida. Aguarde a renovação.</p>}
    {result?.error&&<p role="alert">{result.error}</p>}
  </section>;
}
