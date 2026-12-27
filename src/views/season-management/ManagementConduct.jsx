import { useEffect, useRef, useState } from 'react';
import MailTestPanel from './MailTestPanel';
import { AlertCircle, CalendarDays, ClipboardList, Mail, ShieldCheck, UserRound } from 'lucide-react';
import {
  CONDUCT_RULES, OCCURRENCE_DAYS, OCCURRENCE_LIMIT, OCCURRENCE_STATUSES, emptyMemberManagement,
  occurrenceEmail, occurrenceWindow, showDay, teamDay, windowMessages,
} from '../../utils/seasonManagement';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';

const reviewStatuses = { open: 'Em revisão', retained: 'Permanência confirmada', removed: 'Desligamento confirmado', invalidated: 'Limite revisto após anulação' };
const mailStatuses = {
  submitted: 'Aviso enviado pelo Gmail. Confira a caixa de entrada.', uncertain: 'Envio não confirmado. Confira a caixa de entrada antes de repetir.', quota: 'Cota gratuita do Gmail atingida. Tente novamente após a renovação.', sent: 'Aviso aceito pelo serviço de e-mail.', simulated: 'Aviso entregue na caixa de teste.', queued: 'Aviso na fila. Use Reprocessar aviso se necessário.',
  sending: 'Envio em andamento.', failed: 'O serviço de e-mail recusou o envio. Você pode reprocessar o aviso.',
  disabled: 'Avisos por e-mail desativados nas configurações da temporada.', unconfigured: 'O serviço de e-mail precisa ser configurado.',
  'missing-student': 'Cadastre o e-mail do aluno antes de avisar os três perfis.', 'not-sent': 'Aviso ainda sem envio.',
  expired: 'Prazo de reenvio automático encerrado. Confira o histórico do provedor.', paused: 'Envio pausado nas configurações da temporada.', cancelled: 'Envio cancelado. A ocorrência foi anulada.',
};

export function ConductRules() {
  return <section className="smg-panel">
    <h3><ClipboardList size={19} /> Combinados do treino</h3>
    <p>Durante o treino, use o tempo e os materiais para a atividade combinada. Pedir ajuda, fazer uma pausa autorizada e errar ou repetir um teste fazem parte da rotina.</p>
    <ul className="smg-rule-list">{Object.entries(CONDUCT_RULES).map(([key, rule]) => <li key={key}><strong>{rule.title}</strong><p>{rule.detail}</p></li>)}</ul>
    <ol className="smg-rule-list smg-rule-list--numbered">
      <li>Na primeira confirmação, o técnico registra a orientação e conversa com o aluno.</li>
      <li>Na segunda, o técnico registra o plano de correção e combina o acompanhamento.</li>
      <li>Na terceira em 14 dias corridos, o técnico e a coordenação revisam a permanência após ouvir o aluno.</li>
    </ol>
  </section>;
}

export function ManagementConduct({ api, technical, student, students, season, date, locked, onNavigate, archiveFor, preview, initialStudentId = '' }) {
  const [selection, setSelection] = useState(initialStudentId);
  const entries = students.filter((item) => item?.id).slice().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const selected = technical ? entries.find((item) => item.id === selection) || entries.find((item) => item.status !== 'inactive') || entries[0] : student;
  const summaries = useManagementResource(api, { section: 'summary' }, Boolean(api && technical));
  const prioritized = summaries.data?.members.filter((item) => item.open || item.pending > 0 || item.count === OCCURRENCE_LIMIT - 1) || [];
  return <section className="smg" aria-label="Convivência">
    <header className="smg-title"><ShieldCheck size={26} /><div><h2>{technical ? 'Convivência' : 'Meus combinados'}</h2><p>Ocorrências confirmadas contam pelos {OCCURRENCE_DAYS} dias corridos mais recentes, pela data em que aconteceram.</p></div></header>
    {archiveFor}
    {!api && <div className="smg-callout"><ShieldCheck size={20} /> A consulta e o registro de ocorrências exigem o acesso autenticado da equipe.</div>}
    {api && technical && <section className="smg-panel">
      <h3><UserRound size={19} /> Selecionar aluno</h3>
      <label className="smg-select">Integrante<select aria-label="Integrante" value={selected?.id || ''} disabled={!entries.length} onChange={(event) => setSelection(event.target.value)}>
        {!entries.length && <option value="">Nenhum integrante cadastrado</option>}
        {entries.map((item) => <option value={item.id} key={item.id}>{item.name}{item.status === 'inactive' ? ' (inativo)' : ''}</option>)}
      </select></label>
      {!entries.length && <p className="smg-muted">Depois da seleção, cadastre os integrantes para acompanhar a convivência.</p>}
      <ResourceState resource={summaries} />
      {prioritized.length > 0 && <ul className="smg-chips" aria-label="Acompanhamentos em destaque">{prioritized.map((item) => {
        const person = entries.find((entry) => entry.id === item.id);
        return person && <li key={item.id}><ActionButton onClick={() => setSelection(item.id)}>{person.name} · {item.open ? 'Revisão aberta' : item.pending ? item.pending + ' em análise' : '2 na janela'}</ActionButton></li>;
      })}</ul>}
    </section>}
    {api && selected && <StudentConduct key={season.id + '/' + selected.id} api={api} preview={preview} technical={technical} student={selected} students={students} date={date} startDate={season.startDate} locked={locked} onNavigate={onNavigate}
      onChanged={technical ? () => { setSelection(selected.id); summaries.refresh(); } : undefined} />}
    <ConductRules />
  </section>;
}

function StudentConduct({ api, student, students, date, startDate, technical, locked, onNavigate, onChanged, preview }) {
  const [exampleId, setExampleId] = useState('');
  const resource = useManagementResource(api, { section: 'conduct', studentId: student.id });
  const directory = useManagementResource(api, { section: 'directory' }, technical && !locked);
  const [saved, setSaved] = useState(null);
  const recordId = useRef('');
  const member = saved?.member || resource.data?.member || emptyMemberManagement();
  const window = occurrenceWindow(member.occurrences, date);
  const review = member.cases.find((item) => item.status === 'open');
  const latestReview = member.cases.at(-1);
  const canChange = technical && !locked;
  const isActive = student.status !== 'inactive';
  const canRecord = canChange && isActive && Boolean(startDate && date >= startDate);

  function changed(response) {
    setSaved(response);
    onChanged?.();
  }

  if (!resource.data && !saved) return <ResourceState resource={resource} />;
  return <>
    {preview && canRecord && <section className="smg-panel smg-trial">
      <div><h3><Mail size={20} /> Testar e-mail de ocorrência</h3>
        <p>Prepare um registro fictício para {student.name} e confira a orientação antes de confirmar o envio para você.</p></div>
      <ActionForm successText="" onAction={async () => {
        const existing = member.occurrences.find((entry) => entry.status === 'pending' && entry.id.startsWith('exemplo-'));
        if (existing) return { member, id: existing.id };
        const id = 'exemplo-' + crypto.randomUUID();
        const minute = member.occurrences.filter((entry) => entry.id.startsWith('exemplo-')).length;
        const time = String(7 + Math.floor((minute % 120) / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
        const data = await api.write({ action: 'record', id, studentId: student.id, status: 'pending', date, time,
          rule: 'distraction', facts: 'Exemplo de teste • Um jogo foi aberto durante o bloco de programação.' });
        return { member: data.member, id };
      }} onSuccess={({ member, id }) => {
        setExampleId(id);
        changed({ member });
        if (id === exampleId) document.getElementById(id)?.scrollIntoView({ block: 'center' });
      }}><ActionButton type="submit" primary>Preparar ocorrência de teste</ActionButton></ActionForm>
    </section>}
    <div className="smg-grid">
      <section className="smg-panel" aria-label="Contagem atual">
        <h3><CalendarDays size={19} /> {technical ? student.name : 'Minha contagem'}</h3>
        {locked ? <p className="smg-muted">Histórico da temporada para consulta.</p> : <>
          <div className="smg-count"><strong>{window.count}<span> / {OCCURRENCE_LIMIT}</span></strong><span className="smg-muted">{showDay(window.start)} a {showDay(window.through)}</span></div>
          {windowMessages(window).map((message) => <p key={message} className={window.count === 2 ? 'smg-text-warn' : 'smg-muted'}>{message}</p>)}
        </>}
        {latestReview && <p className={review ? 'smg-text-warn' : 'smg-muted'}>Permanência: {reviewStatuses[latestReview.status]}.</p>}
        <button type="button" className="smg-link" onClick={() => { setSaved(null); resource.refresh(); }}>Atualizar registros</button>
      </section>
      {canRecord && <section className="smg-panel">
        <h3>Registrar fato observado</h3>
        <ActionForm onAction={(values) => {
          if (!recordId.current) recordId.current = crypto.randomUUID();
          return api.write({ action: 'record', id: recordId.current, studentId: student.id, ...Object.fromEntries(values) });
        }} onSuccess={(response, form) => { recordId.current = ''; changed(response); form.reset(); }}>
          <div className="smg-fields">
            <label>Data do fato<input type="date" name="date" defaultValue={date} min={startDate} max={date} required /></label>
            <label>Horário aproximado<input type="time" name="time" required /></label>
          </div>
          <label>Regra<select name="rule" aria-label="Regra" defaultValue="" required><option disabled value="">Selecione</option>{Object.entries(CONDUCT_RULES).map(([key, rule]) => <option value={key} key={key}>{rule.title}</option>)}</select></label>
          <label>O que aconteceu?<textarea name="facts" minLength={10} maxLength={420} rows={3} required /></label>
          <label>Tratamento<select name="status" aria-label="Tratamento" defaultValue="pending"><option value="pending">Abrir análise</option><option value="orientation">Registrar orientação</option></select></label>
          <ActionButton type="submit" primary>Salvar registro</ActionButton>
        </ActionForm>
      </section>}
    </div>
    {technical && saved?.mail && <p className="smg-callout" role="status"><Mail size={19} /> {mailStatuses[saved.mail.status]}</p>}
    {review && <section className="smg-panel smg-panel--warn">
      <h3><AlertCircle size={19} /> Revisão de permanência aberta</h3>
      <p>{technical ? 'Confira os fatos que sustentam a revisão e registre a decisão com a coordenação.' : 'O técnico vai conversar com você antes de decidir sobre sua permanência.'}</p>
      {technical && review.occurrenceIds && <ul className="smg-rule-list">{member.occurrences.filter((item) => review.occurrenceIds.includes(item.id)).map((item) => <li key={item.id}>{showDay(item.date)} · {CONDUCT_RULES[item.rule]?.title}</li>)}</ul>}
      {canChange && isActive && <DecisionForm api={api} review={review} directory={directory} student={student} students={students} changed={changed} />}
    </section>}
    {technical && latestReview?.status === 'removed' && <section className="smg-panel">
      <h3>Passagem da vaga</h3>
      <p>{latestReview.replacementId ? (students.find((item) => item.id === latestReview.replacementId)?.name || 'O suplente') + ' recebeu a vaga. Confira o primeiro treino e as permissões de acesso.' : 'A vaga está aberta. Confira os suplentes e o rodízio para a próxima atividade.'}</p>
      {!locked && <div className="smg-actions"><ActionButton onClick={() => onNavigate('students')}>Conferir acessos</ActionButton><ActionButton onClick={() => onNavigate('kanban')}>Redistribuir tarefas abertas</ActionButton><ActionButton onClick={() => onNavigate('rotation')}>Conferir o rodízio</ActionButton></div>}
    </section>}
    <section className="smg-panel">
      <h3><ClipboardList size={19} /> Histórico de registros</h3>
      {member.occurrences.length ? <div className="smg-stack">{member.occurrences.slice().reverse().map((item) => <OccurrenceEntry key={item.id + (exampleId === item.id ? '-selected' : '')} preview={preview} example={exampleId === item.id} item={item} member={member} api={api} studentId={student.id} technical={technical} locked={locked} canConfirm={isActive} onChanged={changed} />)}</div> : <p className="smg-muted">Nenhum registro nesta temporada.</p>}
    </section>
  </>;
}

function DecisionForm({ api, review, directory, student, students, changed }) {
  const [decision, setDecision] = useState('');
  const available = directory.data?.reserves.filter((item) => item.ready && students.some((person) => person.id === item.studentId && person.status === 'inactive')) || [];
  return <ActionForm onAction={(values) => api.write({ action: 'resolve', studentId: student.id, id: review.id, decision, reason: values.get('reason'), replacementId: values.get('replacementId'), heardStudent: values.has('heard'), reviewedBySchool: values.has('coordinated') })} onSuccess={changed}>
    <label>Decisão<select name="decision" aria-label="Decisão" value={decision} onChange={(event) => setDecision(event.target.value)} required><option value="" disabled>Selecione</option><option value="retained">Manter aluno na equipe</option><option value="removed">Confirmar desligamento da equipe</option></select></label>
    {decision === 'removed' && <>
      <p className="smg-text-warn">Ao confirmar, o acesso de {student.name} será inativado e o histórico será preservado.</p>
      <ResourceState resource={directory} />
      <label>Suplente preparado<select name="replacementId" aria-label="Suplente preparado"><option value="">Manter a vaga aberta</option>{available.map((item) => <option key={item.studentId} value={item.studentId}>{students.find((person) => person.id === item.studentId).name}</option>)}</select></label>
    </>}
    <label>Justificativa<textarea name="reason" minLength={10} maxLength={350} rows={2} required /></label>
    <label className="smg-checkbox"><input type="checkbox" name="heard" required /> Registrei a escuta do aluno.</label>
    <label className="smg-checkbox"><input type="checkbox" name="coordinated" required /> A coordenação revisou a decisão.</label>
    <ActionButton type="submit" primary>Registrar decisão</ActionButton>
  </ActionForm>;
}

function OccurrenceEntry({ item, member, api, studentId, technical, locked, canConfirm, onChanged, preview, example }) {
  const [reviewMode, setReviewMode] = useState(example ? 'confirm' : '');
  const panel = useRef(null);
  useEffect(() => {
    if (example) panel.current?.scrollIntoView({ block: 'center' });
  }, [example]);
  const rule = CONDUCT_RULES[item.rule];
  return <details ref={panel} id={example ? item.id : undefined} open={example || undefined} className="smg-detail smg-occurrence">
    <summary><span>{showDay(item.date)} · {item.time} · {rule?.title || 'Ocorrência'}</span><span className={'smg-status smg-status--' + item.status}>{OCCURRENCE_STATUSES[item.status]}</span></summary>
    <p>{item.facts}</p>
    {technical && rule?.urgent && <p className="smg-text-warn">Acione o adulto responsável imediatamente e siga o procedimento da escola.</p>}
    {item.response && <p><strong>Manifestação do aluno: </strong>{item.response.text}</p>}
    {item.followUp && <p><strong>Orientação do técnico: </strong>{item.followUp}</p>}
    {item.cancellation && <p><strong>Motivo da anulação: </strong>{item.cancellation.reason}</p>}
    {!locked && !technical && item.status === 'pending' && <ActionForm onAction={(values) => api.write({ action: 'respond', id: item.id, response: values.get('response') })} onSuccess={onChanged}>
      <label>Sua versão do que aconteceu<textarea name="response" minLength={3} maxLength={350} rows={3} defaultValue={item.response?.text} required /></label><ActionButton type="submit">Salvar manifestação</ActionButton>
    </ActionForm>}
    {!locked && technical && (item.status === 'pending' || item.status === 'confirmed') && <div className="smg-actions">
      {item.status === 'pending' && canConfirm && <ActionButton onClick={() => setReviewMode(reviewMode === 'confirm' ? '' : 'confirm')}>Revisar confirmação</ActionButton>}
      <ActionButton onClick={() => setReviewMode(reviewMode === 'void' ? '' : 'void')}>Anular</ActionButton>
    </div>}
    {preview && !locked && technical && reviewMode === 'confirm' && item.status !== 'voided' && <MailTestPanel
      tokenForCoach={preview.tokenForCoach} example={example} confirmed={item.status === 'confirmed'}
      onConfirm={async (followUp) => {
        const data = await api.write({ action: 'confirm', id: item.id, studentId, followUp });
        onChanged(data);
        return data;
      }} />}
    {!locked && technical && reviewMode && !(preview && reviewMode === 'confirm') && item.status !== 'voided' && <ActionForm key={reviewMode} onAction={(values) => api.write({ action: reviewMode, id: item.id, studentId, ...Object.fromEntries(values) })} onSuccess={(data) => { onChanged(data); setReviewMode(''); }}>
      <label>{reviewMode === 'confirm' ? 'Orientação dada ou plano de correção' : 'Justificativa da anulação'}<textarea name={reviewMode === 'confirm' ? 'followUp' : 'reason'} minLength={5} maxLength={320} rows={2} required /></label>
      <ActionButton type="submit" primary>{reviewMode === 'confirm' ? 'Confirmar ocorrência' : 'Confirmar anulação'}</ActionButton>
    </ActionForm>}
    {technical && item.status === 'confirmed' && <MailDetail id={item.id} studentId={studentId} api={api} member={member} item={item} locked={locked} />}
  </details>;
}

function MailDetail({ api, id, studentId, member, item, locked }) {
  const [open, setOpen] = useState(false);
  const resource = useManagementResource(api, { section: 'mail', studentId, id }, open);
  const [notice, setNotice] = useState(null);
  const current = notice || resource.data?.mail;
  const window = occurrenceWindow(member.occurrences, item.confirmation?.at ? teamDay(new Date(item.confirmation.at)) : item.date);
  const message = occurrenceEmail(item, window, member.cases.some((entry) => entry.id === item.id));
  return <div className="smg-mail">
    <ActionButton onClick={() => setOpen(!open)} aria-expanded={open}><Mail size={16} /> {open ? 'Fechar aviso por e-mail' : 'Ver aviso por e-mail'}</ActionButton>
    {open && <div className="smg-notebox">
      <ResourceState resource={resource} />
      {current && <p>{mailStatuses[current.status]}</p>}
      {current?.recipients?.length > 0 && <p>Destinatários: {current.recipients.join(', ')}</p>}
      <strong>{current?.message?.subject || message.subject}</strong><p className="smg-preline">{current?.message?.text || message.text}</p>
      {!locked && current && !['sent', 'submitted', 'uncertain', 'simulated', 'expired', 'cancelled', 'disabled', 'unconfigured', 'missing-student', 'paused', 'sending'].includes(current.status) && <ActionForm onAction={() => api.write({ action: 'mail', id, studentId })} onSuccess={(data) => setNotice(data.mail)} successText="Fila de envio atualizada."><ActionButton type="submit">Reprocessar aviso</ActionButton></ActionForm>}
      {current?.status === 'sending' && <button type="button" className="smg-link" onClick={() => { setNotice(null); resource.refresh(); }}>Atualizar envio</button>}
    </div>}
  </div>;
}
