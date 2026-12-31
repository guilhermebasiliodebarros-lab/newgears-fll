import { useState } from 'react';
import { ArrowRightLeft, BookOpen } from 'lucide-react';
import { HANDOFF_FRONTS, getHandoffNotes, handoffFromClosing } from '../../utils/rotationHandoff';
import { showDay } from '../../utils/seasonManagement';
import { ActionForm, ActionButton, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';

const empty = { result: '', evidence: '', next: '' };
const newId = () => 'handoff-' + Date.now().toString(36).padStart(10, '0') + '-' + crypto.randomUUID();
export default function RotationHandoff({ api, season, date, technical, handoffs = [], onPublish, onWithdraw, onNavigate }) {
  const [sourceDate, setSourceDate] = useState(date);
  const [front, setFront] = useState(HANDOFF_FRONTS[0]);
  const [draft, setDraft] = useState(empty);
  const [reviewed, setReviewed] = useState(false);
  const [id, setId] = useState(newId);
  const [showForm, setShowForm] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [withdrawId, setWithdrawId] = useState('');
  const ready = Boolean(technical && api && season.startDate && date >= season.startDate && onPublish);
  const source = useManagementResource(api, { section: 'daily', date: sourceDate }, Boolean(ready && showForm && sourceDate >= season.startDate && sourceDate <= date));
  const notes = getHandoffNotes(handoffs, season.id);
  const latest = HANDOFF_FRONTS.map(front=>notes.find(note=>note.location===front)).filter(Boolean).sort((a,b)=>b.date.localeCompare(a.date));
  const visible = showAll ? notes : latest;
  const records = (source.data?.records || []).filter(record => record.closing && record.date === sourceDate);
  function update(key, value) { setDraft(previous => ({ ...previous, [key]: value })); setReviewed(false); }
  function changeSourceDate(nextDate) {
    if (nextDate === sourceDate) return;
    // Never carry content copied from one closure into a different day. Warn
    // before discarding any unsaved notes, so manually written text is safe.
    if (Object.values(draft).some(value => String(value).trim()) &&
        !window.confirm('Trocar a data e limpar o rascunho atual da passagem?')) return;
    setSourceDate(nextDate);
    setDraft(empty);
    setReviewed(false);
    setId(newId());
  }
  return <section className="smg-panel smg-handoff" id="passagem-de-bastao" aria-label="Passagem de bastão">
    <div className="smg-split"><div><h3><ArrowRightLeft size={20} /> Passagem de bastão</h3>
      <p className="smg-muted">Quem assume uma frente encontra o último teste, o resultado, a evidência e o próximo passo. É memória da equipe, não uma avaliação nem uma cobrança de XP.</p></div>
      {ready && <ActionButton primary onClick={() => setShowForm(value => !value)} aria-expanded={showForm}>{showForm ? 'Recolher formulário' : 'Nova passagem'}</ActionButton>}
    </div>
    {technical ? <p className="smg-muted">Aproveite o fechamento individual do treino, confira o que deve ser compartilhado e publique somente a parte técnica para os integrantes ativos.</p>
      : <p className="smg-notebox">Ao assumir uma frente, confira a última passagem e combine o próximo teste. Antes do rodízio, registre no fechamento o nome da versão, o que testou, o resultado e a referência. O técnico compartilha a parte técnica com a equipe.</p>}
    {!ready && technical && <p className="smg-notebox">A publicação ficará disponível no acesso autenticado do técnico após o início da temporada.</p>}
    {ready && showForm && <ActionForm onAction={() => onPublish({ id, date: sourceDate, today: date, front, ...draft, reviewed })}
      onSuccess={() => { setDraft(empty); setReviewed(false); setId(newId()); }} successText="Passagem publicada para a equipe.">
      <label>Dia do registro<input type="date" required min={season.startDate} max={date} value={sourceDate} onChange={event=>changeSourceDate(event.target.value)} /></label>
      <label>Frente que receberá o bastão<select value={front} onChange={event=>{setFront(event.target.value);setReviewed(false);}}>{HANDOFF_FRONTS.map(name=><option key={name}>{name}</option>)}</select></label>
      <ResourceState resource={source} />
      {source.data && <div className="smg-notebox"><strong>Aproveitar fechamento já salvo</strong>
        {records.length ? <ul className="smg-stack">{records.map(record => <li key={record.studentId}><ActionButton onClick={() => {setDraft(handoffFromClosing(record.closing));setReviewed(false);}}><BookOpen size={16} /> Usar fechamento de {record.studentName}</ActionButton></li>)}</ul>
          : <p>Nenhum fechamento salvo neste dia. Você pode registrar a passagem com as informações técnicas que a equipe confirmou.</p>}
        <p className="smg-muted">A seleção preenche um rascunho; não publica nome nem dados privados do integrante. Revise todo o conteúdo abaixo.</p>
      </div>}
      <label>Último teste e resultado<textarea required rows={2} maxLength={300} minLength={3} value={draft.result} onChange={e=>update('result',e.target.value)} placeholder="Ex.: Garra Âncora V2 pegou 2 de 5; escapou ao virar." /></label>
      <label>Evidência ou pendência<textarea required rows={2} maxLength={340} minLength={3} value={draft.evidence} onChange={e=>update('evidence',e.target.value)} placeholder="Ex.: Foto em Oficina, Garra Âncora V2; ou falta registrar a foto." /></label>
      <label>Próximo passo<textarea required rows={2} maxLength={300} minLength={3} value={draft.next} onChange={e=>update('next',e.target.value)} placeholder="Ex.: Testar abertura menor, repetir cinco vezes." /></label>
      <label className="smg-checkbox"><input type="checkbox" required checked={reviewed} onChange={e=>setReviewed(e.target.checked)} /> Conferi: somente informações técnicas para a equipe. Sem avaliações, dados pessoais ou referências privadas.</label>
      <ActionButton type="submit" primary disabled={!reviewed}>Publicar passagem</ActionButton>
    </ActionForm>}
    {visible.length > 0 ? <>
      <p className="smg-muted">{showAll ? 'Histórico da temporada' : 'Último registro disponível por frente'} · {notes.length} {notes.length===1?'registro':'registros'}</p>
      <div className="smg-handoff-grid">{visible.map(note => <article key={note.id} className="smg-notebox">
        <h4>{note.location}</h4><small>{showDay(note.date)}</small><p className="smg-preline">{note.description}</p>
        <p className="smg-muted">Quem assume: abra a referência existente e explique com suas palavras o teste que fará a seguir.</p>
        {technical && onWithdraw && (withdrawId===note.id ? <ActionForm onAction={()=>onWithdraw(note)} onSuccess={()=>setWithdrawId('')} successText="Passagem retirada."><p>Retirar esta passagem do painel da equipe? Faça isso apenas para corrigir um registro publicado por engano.</p><div className="smg-actions"><ActionButton type="submit">Confirmar retirada</ActionButton><ActionButton onClick={()=>setWithdrawId('')}>Cancelar</ActionButton></div></ActionForm> : <ActionButton onClick={()=>setWithdrawId(note.id)}>Retirar registro incorreto</ActionButton>)}
      </article>)}</div>
      {notes.length > latest.length && <ActionButton onClick={()=>setShowAll(value=>!value)}>{showAll?'Mostrar últimas passagens':'Ver histórico da temporada'}</ActionButton>}
    </> : <p className="smg-notebox">Ainda não há passagens publicadas nesta temporada. Ao primeiro rodízio, registrem o contexto antes de trocar os responsáveis.</p>}
    <div className="smg-actions"><ActionButton onClick={()=>onNavigate('engineering')}>Abrir oficina</ActionButton><ActionButton onClick={()=>onNavigate('logbook')}>Abrir meu diário</ActionButton></div>
  </section>;
}
