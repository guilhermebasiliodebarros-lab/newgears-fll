import { useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export function ResourceState({ resource }) {
  if (resource.loading) return <p className="smg-muted" role="status">Carregando…</p>;
  if (resource.error) return <div className="smg-callout smg-callout--warn" role="alert"><AlertCircle size={20} /><div><p>{resource.error}</p><button type="button" className="smg-link" onClick={resource.refresh}><RefreshCw size={16} /> Tentar novamente</button></div></div>;
  return null;
}

export function ActionForm({ onAction, onSuccess, successText = 'Registro salvo.', children, className = '' }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const submitter = event.nativeEvent.submitter;
    setBusy(true);
    setResult(null);
    try {
      const response = await onAction(new FormData(form));
      setResult({ message: successText });
      onSuccess?.(response, form, submitter);
    } catch (error) {
      setResult({ error: error.message || 'Não foi possível salvar.' });
    } finally { setBusy(false); }
  }
  return <form className={'smg-form ' + className} onSubmit={submit}>
    <fieldset disabled={busy}>{children}</fieldset>
    {busy && <p className="smg-muted" role="status">Salvando…</p>}
    {result && <p role={result.error ? 'alert' : 'status'} className={result.error ? 'smg-text-warn' : 'smg-text-good'}>{result.error || result.message}</p>}
  </form>;
}

export function ActionButton({ children, primary = false, ...props }) {
  return <button className={'smg-button' + (primary ? ' smg-button--solid' : '')} type="button" {...props}>{children}</button>;
}
