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

export default function MailTestPanel({ tokenForCoach, onConfirm, example = false, confirmed = false }) {
  const opensWithOutlook = new URLSearchParams(window.location.search).get('canal') === 'outlook';
  const [sendCopy, setSendCopy] = useState(example || opensWithOutlook);
  const [trial, setTrial] = useState(null);
  const [followUp, setFollowUp] = useState(example ? 'Fiz uma orientação individual e combinei a retomada da tarefa.' : '');
  const wantsMail = !onConfirm || sendCopy;
  const [service, setService] = useState(null);
  const [provider, setProvider] = useState(opensWithOutlook ? 'outlook' : 'resend');
  const [retry, setRetry] = useState(0);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [hasLocalKey, setHasLocalKey] = useState(false);
  const keyField = useRef(null);
  const request = useRef(null);
  const sending = useRef(false);
  const usesOutlook = provider === 'outlook' && (service?.local ?? !service);
  const directOutlook = service?.outlook?.delivery === 'direct';
  const address = usesOutlook ? service?.outlook?.recipient || '' : service?.recipient || typed;
  const sample = !onConfirm || trial ? sampleOccurrenceMail(trial || undefined) : null;
  const canUseTemporaryKey = !usesOutlook && service?.local && !service.configured && ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);

  useEffect(() => {
    if (!wantsMail) return;
    const controller = new AbortController();
    mailRequest(tokenForCoach, null, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setService(data); })
      .catch((error) => { if (!controller.signal.aborted) setService({ error: error.message }); });
    return () => controller.abort();
  }, [tokenForCoach, retry, wantsMail]);

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    if (onConfirm && confirmed && !trial) return;
    setResult(null);
    try {
      if (!wantsMail) {
        sending.current = true;
        setBusy(true);
        await onConfirm(followUp);
        return;
      }
      const recipient = managementEmail(address);
      if (!recipient) throw new Error('Informe o seu e-mail.');
      const openDraft = event.nativeEvent.submitter?.value === 'draft';
      const localKey = canUseTemporaryKey ? keyField.current?.value.trim() : '';
      if (usesOutlook && !service?.outlook?.ready) throw new Error('Confira a configuração do Outlook na prévia local.');
      if (!usesOutlook && !openDraft && !service?.configured && !localKey) throw new Error('Informe a chave do Resend para enviar pelo sistema.');
      sending.current = true;
      setBusy(true);
      let snapshot = trial;
      if (onConfirm && !snapshot) {
        const response = await onConfirm(followUp);
        if (!response.trial) throw new Error('A confirmação já foi processada. Confira o histórico.');
        snapshot = response.trial;
        setTrial(snapshot);
      }
      if (openDraft) {
        const message = sampleOccurrenceMail(snapshot || undefined);
        window.location.href = 'mailto:' + encodeURIComponent(recipient).replace('%40', '@') + '?subject=' + encodeURIComponent(message.subject) + '&body=' + encodeURIComponent(message.text);
        setResult({ notice: 'Conclua o envio no seu aplicativo de e-mail.' });
        return;
      }
      const transport = usesOutlook ? 'outlook' : undefined;
      const sameRequest = request.current?.recipient === recipient && request.current.provider === transport;
      if (!sameRequest) {
        request.current = { recipient, requestId: crypto.randomUUID(), ...(transport && { provider: transport }),
          ...(snapshot && { trial: snapshot }) };
      }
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

  if (onConfirm && confirmed && !sendCopy) return null;
  const awaitingConfirmation = onConfirm && !confirmed;
  const canSend = usesOutlook ? service?.outlook?.ready : service?.configured || (canUseTemporaryKey && hasLocalKey);
  let submitLabel = 'Enviar pelo sistema';
  if (awaitingConfirmation && !sendCopy) submitLabel = 'Confirmar ocorrência';
  if (awaitingConfirmation && sendCopy) submitLabel = 'Confirmar e enviar para mim';
  if (usesOutlook && wantsMail) submitLabel = awaitingConfirmation ? 'Confirmar e encaminhar ao Outlook' : 'Encaminhar ao Outlook';
  if (trial) submitLabel = 'Tentar enviar novamente';
  const outlookReceipt = result?.receipt?.via === 'outlook' ? result.receipt : null;
  const resendReceipt = outlookReceipt ? null : result?.receipt;
  return <section className="smg-panel smg-mail-test" aria-label={onConfirm ? 'Confirmação na prévia' : 'Teste de entrega de e-mail'}>
    {!onConfirm && <><h2><MailCheck aria-hidden="true" size={23} /> Testar entrega na minha caixa</h2>
      <p className="smg-muted">Receba um exemplo com duas ocorrências fictícias e a data em que a primeira sai da contagem. </p></>}
    {trial && <p className="smg-text-good">Ocorrência confirmada na prévia. Contagem de {trial.count} em 14 dias.</p>}
    {!(onConfirm && result?.receipt) && <form className="smg-form" onSubmit={submit}><fieldset disabled={busy}>
      {awaitingConfirmation && <>
        <label>Orientação dada ou plano de correção<textarea minLength={5} maxLength={320} rows={2} required value={followUp} onChange={(event) => setFollowUp(event.target.value)} /></label>
        <label className="smg-checkbox"><input type="checkbox" checked={sendCopy} onChange={(event) => { setSendCopy(event.target.checked); setHasLocalKey(false); setResult(null); }} />Receber o aviso no meu e-mail ao confirmar</label>
      </>}
      {wantsMail && <>
      {onConfirm && <p className="smg-muted">O aviso leva a data, a contagem e os prazos. Os nomes e relatos ficam nesta aba.</p>}
      {service?.local && <label>Serviço de envio<select value={provider} onChange={(event) => {
        setProvider(event.target.value); setHasLocalKey(false); setResult(null);
      }}><option value="resend">Resend</option><option value="outlook">Outlook do SESI pelo Power Automate</option></select></label>}
      {usesOutlook && <div className="smg-notebox">
        {service?.outlook?.ready && directOutlook && <p>Ao confirmar, a prévia encaminha o aviso diretamente ao Power Automate para envio pelo Outlook do SESI.</p>}
        {service?.outlook?.ready && !directOutlook && <p>O teste entra na fila da pasta <strong>{service.outlook.folder}</strong> do OneDrive corporativo.</p>}
        {!service?.outlook?.ready && <p>Configure o fluxo de teste e o e-mail institucional na cópia local da prévia.</p>}
        <a className="smg-link" href="https://make.powerautomate.com/" target="_blank" rel="noopener noreferrer">Abrir Power Automate <ExternalLink size={14} /></a>
      </div>}
      <label>Meu e-mail de teste<input type="email" required value={address} readOnly={usesOutlook || Boolean(service?.recipient)} autoComplete="email" maxLength={254} onChange={(event) => { setTyped(event.target.value); setResult(null); }} /></label>
      {canUseTemporaryKey && <label>Chave do Resend para este teste<input ref={keyField} type="password" autoComplete="off" spellCheck={false} maxLength={203} placeholder="re_…" onChange={(event) => setHasLocalKey(Boolean(event.target.value.trim()))} />
        <small>Use uma chave com permissão de envio. Com o remetente padrão do Resend, use o e-mail da própria conta. A prévia limpa o campo após a tentativa.</small></label>}
      {canUseTemporaryKey && <a className="smg-link" href="https://resend.com/api-keys" target="_blank" rel="noopener noreferrer">Abrir minhas chaves no Resend <ExternalLink size={14} /></a>}
      </>}
      <div className="smg-actions">
        <ActionButton primary type="submit" value="automatic" disabled={wantsMail && !canSend}>{wantsMail && <Send size={16} />}
          {busy ? 'Processando…' : submitLabel}
        </ActionButton>
        {wantsMail && !usesOutlook && <ActionButton type="submit" value="draft"><ExternalLink size={16} />{awaitingConfirmation ? 'Confirmar e abrir rascunho no meu e-mail' : 'Abrir no meu aplicativo de e-mail'}</ActionButton>}
      </div>
    </fieldset></form>}
    {wantsMail && !service && <p role="status" className="smg-muted">Verificando o serviço de envio…</p>}
    {wantsMail && !usesOutlook && service && !service.configured && !(onConfirm && result?.receipt) && <div className="smg-notebox">
      <p>{service.error || (canUseTemporaryKey ? 'Você também pode configurar uma chave permanente neste computador.' : 'Falta configurar a chave do Resend neste servidor.')}</p>
      <details><summary>Configurar chave no servidor</summary>
        <p>No computador, salve <code>EMAIL_API_KEY</code> no arquivo <code>.env.local</code> do projeto. No Cloudflare Pages, configure o segredo no ambiente publicado e entre como técnico.</p>
        <p>Para o primeiro teste, use o endereço da sua conta Resend. Você pode definir <code>EMAIL_FROM</code> para usar seu remetente verificado.</p>
      </details>
      <button type="button" className="smg-link" onClick={() => { setService(null); setRetry((value) => value + 1); }}>Verificar novamente</button>
    </div>}
    {outlookReceipt && <div role="status" className="smg-notebox">
      <p>{outlookReceipt.status === 'submitted' ? 'Power Automate recebeu o aviso para ' : 'Teste na fila do OneDrive para '}<strong>{outlookReceipt.recipient}</strong>.</p>
      <p>Protocolo <code>{outlookReceipt.id}</code>. Confira a execução do fluxo no Power Automate e a caixa do Outlook.</p>
    </div>}
    {resendReceipt && <div role="status" className="smg-notebox">
      <p>O Resend aceitou o envio para <strong>{resendReceipt.recipient}</strong>. Protocolo <code>{resendReceipt.id}</code>.</p>
      <p>Confira a caixa de entrada e o spam.</p>
    </div>}
    {result?.error && <p role="alert" className="smg-text-warn">{result.error}</p>}
    {result?.notice && <p role="status" className="smg-muted">{result.notice}</p>}
    {sample && <details className="smg-detail"><summary>{trial ? 'Ler o aviso desta ocorrência' : 'Ler o exemplo de e-mail'}</summary><strong>{sample.subject}</strong><p className="smg-preline">{sample.text}</p></details>}
  </section>;
}
