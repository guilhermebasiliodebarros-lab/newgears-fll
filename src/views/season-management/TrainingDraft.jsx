import { useEffect, useState } from 'react';
import { ActionButton } from './ManagementControls';
import { trainingDraftKey, readTrainingDraft, removeTrainingDraft } from '../../utils/trainingDrafts';

const storage = () => { try { return window.sessionStorage; } catch { return null; } };
export function TrainingDraftNotice({ draft, photo = false }) {
  return <div className="smg-notebox" aria-label="Rascunho do treino">
    <p role="status">{draft.pending === 'saved' ? 'Rascunho salvo nesta aba · ainda não enviado.' : draft.pending === 'unsaved' ? 'Rascunho apenas nesta tela: mantenha a página aberta; não foi possível salvá-lo no navegador.' : 'O texto editado pode ficar como rascunho nesta aba.'} {!draft.connected ? 'Sem conexão. Continue preenchendo e envie manualmente quando voltar.' : draft.pending ? 'Envie manualmente para confirmar a entrega.' : ''}</p>
    {photo && <p>A foto não é guardada no rascunho. Se reabrir o formulário, selecione novamente a foto original.</p>}
    {draft.pending && <ActionButton onClick={draft.discard}>Descartar rascunho</ActionButton>}
  </div>;
}
export function PendingTrainingDraft({ scope, kind, confirmedId }) {
  const key = trainingDraftKey(scope, kind);
  const [draft, setDraft] = useState(() => readTrainingDraft(storage(), key, kind));
  const confirmed = Boolean(confirmedId);
  useEffect(()=>{if(draft?.id===confirmedId)removeTrainingDraft(storage(),key);},[draft,confirmedId,key]);
  if (!draft || draft.id===confirmedId) return null;
  const discard = () => { removeTrainingDraft(storage(), key); setDraft(null); };
  return <div className="smg-notebox"><strong>{confirmed ? 'Há um registro no sistema e um rascunho local separado.' : 'Rascunho local ainda não enviado. O horário do formulário não está disponível.'}</strong><p>Confira o texto antes de descartar ou combinar uma regularização com o técnico. O rascunho não conta como entrega.</p>{Object.entries(draft.fields).filter(([name, value])=>value && !['activity','evidenceStatus'].includes(name)).map(([name, value])=><p key={name}>{value}</p>)}<ActionButton onClick={discard}>Descartar rascunho</ActionButton></div>;
}
