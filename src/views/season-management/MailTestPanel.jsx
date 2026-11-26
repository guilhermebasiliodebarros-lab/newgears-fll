import { useEffect, useRef, useState } from 'react';
import { ExternalLink, MailCheck, Send } from 'lucide-react';
import { managementEmail, sampleOccurrenceMail } from '../../utils/seasonManagement';
import { ActionButton } from './ManagementControls';

async function mailRequest(tokenForCoach, input, signal) {
  const token = await tokenForCoach?.();
  const headers = token ? { Authorization: 'Bearer ' + token } : {};
  if (input) Object.assign(headers, { 'Content-Type': 'application/json', 'X-NewGears-Mail-Test': '1' });
  const response = await fetch('/api/team-management/mail-test', {
    method: input ? 'POST' : 'GET', headers, body: input ? JSON.stringify(input) : undefined,
    cache: 'no-store', mode: 'same-origin', redirect: 'error', signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || (!input && typeof data.configured !== 'boolean')) throw new Error(data.error || 'O teste automático está indisponível neste endereço.');
  return data;
}

export default function MailTestPanel({ tokenForCoach }) {
  const [service, setService] = useState(null);
  const [retry, setRetry] = useState(0);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [hasLocalKey, setHasLocalKey] = useState(false);
  const keyField = useRef(null);
  const request = useRef(null);
  const sending = useRef(false);
  const address = service?.recipient || typed;
  const sample = sampleOccurrenceMail();
  const canUseTemporaryKey = service?.local && !service.configured && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  useEffect(() => {
    const controller = new AbortController();
    mailRequest(tokenForCoach, null, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setService(data); })
      .catch((error) => { if (!controller.signal.aborted) setService({ error: error.message }); });
    return () => controller.abort();
  }, [tokenForCoach, retry]);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    setResult(null);
    try {
      const recipient = managementEmail(address);
      if (!recipient) throw new Error('Informe o seu e-mail.');
      if (event.nativeEvent.submitter?.value === 'draft') {
        window.location.href = 'mailto:' + encodeURIComponent(recipient) + '?subject=' + encodeURIComponent(sample.subject) + '&body=' + encodeURIComponent(sample.text);
        setResult({ notice: 'Conclua o envio no seu aplicativo de e-mail.' });
        return;
      }
      const localKey = canUseTemporaryKey ? keyField.current?.value.trim() : '';
      if (!service?.configured && !localKey) throw new Error('Informe a chave do Resend para enviar pelo sistema.');
      if (request.current?.recipient !== recipient) request.current = { recipient, requestId: crypto.randomUUID() };
      sending.current = true;
      setBusy(true);
      const receipt = await mailRequest(tokenForCoach, localKey ? { ...request.current, localKey } : request.current);
      request.current = null;
      setResult({ receipt });
    } catch (error) {
      setResult({ error: error.message || 'Não foi possível confirmar o envio.' });
    } finally {
      if (sending.current && keyField.current) { keyField.current.value = ''; setHasLocalKey(false); }
      sending.current = false;
      setBusy(false);
    }
  }

  return <section className="smg-panel smg-mail-test" aria-label="Teste de entrega de e-mail">
    <h2><MailCheck aria-hidden="true" size={23} /> Testar entrega na minha caixa</h2>
    <p className="smg-muted">Receba um exemplo com duas ocorrências fictícias e a data em que a primeira sai da contagem. O teste usa um único destinatário.</p>
    <form className="smg-form" onSubmit={submit}><fieldset disabled={busy}>
      <label>Meu e-mail de teste<input type="email" required value={address} readOnly={Boolean(service?.recipient)} autoComplete="email" maxLength={254} onChange={(event) => { setTyped(event.target.value); setResult(null); }} /></label>
      {canUseTemporaryKey && <label>Chave do Resend para este teste<input ref={keyField} type="password" autoComplete="off" spellCheck={false} maxLength={203} placeholder="re_…" onChange={(event) => setHasLocalKey(Boolean(event.target.value.trim()))} />
        <small>Use uma chave com permissão de envio e o e-mail da sua conta Resend. A chave é usada uma vez pelo servidor local e apagada do campo após a tentativa.</small></label>}
      {canUseTemporaryKey && <a className="smg-link" href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer">Abrir minhas chaves no Resend <ExternalLink size={14} /></a>}
      <div className="smg-actions">
        <ActionButton primary type="submit" value="automatic" disabled={!service?.configured && !(canUseTemporaryKey && hasLocalKey)}><Send size={16} />{busy ? 'Enviando…' : 'Enviar pelo sistema'}</ActionButton>
        <ActionButton type="submit" value="draft"><ExternalLink size={16} />Abrir no meu aplicativo de e-mail</ActionButton>
      </div>
    </fieldset></form>
    {!service && <p role="status" className="smg-muted">Verificando o serviço de envio…</p>}
    {service && !service.configured && <div className="smg-notebox">
      <p>{service.error || (canUseTemporaryKey ? 'Você também pode configurar uma chave permanente neste computador.' : 'Falta configurar a chave do Resend neste servidor.')}</p>
      <details><summary>Configurar chave no servidor</summary>
        <p>No computador, salve <code>EMAIL_API_KEY</code> no arquivo <code>.env.local</code> do projeto. No Cloudflare Pages, configure o segredo no ambiente publicado e entre como técnico.</p>
        <p>Para o primeiro teste, use o endereço da sua conta Resend. Você pode definir <code>EMAIL_FROM</code> para usar seu remetente verificado.</p>
      </details>
      <button type="button" className="smg-link" onClick={() => { setService(null); setRetry((value) => value + 1); }}>Verificar novamente</button>
    </div>}
    {result?.receipt && <p role="status" className="smg-notebox">O Resend aceitou o envio para <strong>{result.receipt.recipient}</strong>. Confira sua caixa de entrada e o spam. Protocolo <code>{result.receipt.id}</code>.</p>}
    {result?.error && <p role="alert" className="smg-text-warn">{result.error}</p>}
    {result?.notice && <p role="status" className="smg-muted">{result.notice}</p>}
    <details className="smg-detail"><summary>Ler o exemplo de e-mail</summary><strong>{sample.subject}</strong><p className="smg-preline">{sample.text}</p></details>
  </section>;
}
