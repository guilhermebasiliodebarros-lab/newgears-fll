import { useRef, useState, useSyncExternalStore } from 'react';
import { trainingDraftKey, readTrainingDraft, saveTrainingDraft, removeTrainingDraft } from '../../utils/trainingDrafts';
const subscribe = callback => { window.addEventListener('online', callback); window.addEventListener('offline', callback); return () => { window.removeEventListener('online', callback); window.removeEventListener('offline', callback); }; };
const online = () => navigator.onLine !== false;
const storage = () => { try { return window.sessionStorage; } catch { return null; } };
export function ensureTrainingOnline() { if (!online()) throw Error('Sem conexão: nada foi enviado. Quando voltar, envie manualmente.'); }
export function useTrainingDraft(scope, kind, initial) {
  const key = trainingDraftKey(scope, kind);
  const [recovered] = useState(() => readTrainingDraft(storage(), key, kind));
  const [fields, setFields] = useState(() => ({ ...initial, ...recovered?.fields }));
  const [pending, setPending] = useState(recovered ? 'saved' : '');
  const ref = useRef(fields);
  const id = useRef(recovered?.id || crypto.randomUUID());
  const connected = useSyncExternalStore(subscribe, online);
  function persist(next = ref.current) { setPending(saveTrainingDraft(storage(), key, kind, id.current, next) ? 'saved' : 'unsaved'); }
  function change(values) { ref.current = { ...ref.current, ...values }; setFields(ref.current); persist(); }
  function clear() { removeTrainingDraft(storage(), key); setPending(''); }
  function discard() { clear(); ref.current = { ...initial }; setFields(ref.current); id.current = crypto.randomUUID(); }
  return { fields, change, persist, clear, discard, pending, connected, requestId: () => id.current };
}
