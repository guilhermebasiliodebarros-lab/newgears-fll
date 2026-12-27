import { useRef, useState } from 'react';
import { ArrowUpRight, Check, History, LockKeyhole, Trophy, Undo2, Zap } from 'lucide-react';
import { TASK_XP, xpProgress } from '../../utils/seasonXp';
import { adjustStudentXp, undoStudentXp } from '../../services/studentXp';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', timeZone: 'America/Sao_Paulo' });

function Balance({ name, value }) {
  const { xp, level, next, remaining, percent } = xpProgress(value);
  return <div className="smg-xp-balance">
    <div className="smg-split"><h3>{name}</h3><span className="smg-xp-level"><Zap size={15} />{level}</span></div>
    <strong>{xp.toLocaleString('pt-BR')} XP</strong>
    <progress value={percent} max="100" aria-label="Progresso no nível" />
    <p>{next ? 'Faltam ' + remaining.toLocaleString('pt-BR') + ' XP para ' + next + '.' : 'Você alcançou o último nível.'}</p>
  </div>;
}

function AdjustXp({ service, refresh }) {
  const operation = useRef(null);
  const reasonField = useRef(null);
  return <ActionForm onAction={async (form) => {
    const reason = String(form.get('reason')).trim();
    const amount = Number(form.get('amount')) * (form.get('kind') === 'correction' ? -1 : 1);
    if (!Number.isSafeInteger(amount) || !amount || Math.abs(amount) > 10000 || reason.length < 3 || /:\s*$/.test(reason)) throw new Error('Confira a quantidade e o motivo.');
    if (!operation.current || operation.current.amount !== amount || operation.current.reason !== reason) {
      operation.current = { amount, reason, operationId: crypto.randomUUID() };
    }
    return adjustStudentXp({ ...service, ...operation.current, source: 'manual', sourceLabel: amount > 0 ? 'Reconhecimento' : 'Correção de XP', notifyStudent: true });
  }} onSuccess={(_result, form) => { operation.current = null; form.reset(); refresh(); }} successText="XP atualizado.">
    <h3><Zap size={18} /> Lançar XP</h3>
    <div className="smg-fields">
      <label>Tipo de lançamento<select name="kind"><option value="reward">Conceder XP</option><option value="correction">Retirar XP</option></select></label>
      <label>Quantidade de XP<input name="amount" type="number" min="1" max="10000" step="1" defaultValue={TASK_XP} required /></label>
    </div>
    <p className="smg-muted">Reconheça uma contribuição concreta: colaboração, iniciativa, evolução ou solução de problemas. Não use XP por quantidade de horas.</p>
    <div className="smg-actions" aria-label="Sugestões de reconhecimento">{['Colaboração','Iniciativa','Evolução','Solução de problema','Registro de evidências'].map(label=><ActionButton key={label} onClick={()=>{const field=reasonField.current;if(field){field.value=label+': ';field.focus();field.setSelectionRange(field.value.length,field.value.length);}}}>{label}</ActionButton>)}</div>
    <label>Motivo visível ao aluno<input ref={reasonField} name="reason" minLength={3} maxLength={200} placeholder="Ex.: ajudou a equipe a testar o protótipo" required /></label>
    <ActionButton type="submit" primary><Check size={16} /> Registrar XP</ActionButton>
  </ActionForm>;
}

function Statement({ records, service, refresh }) {
  const [undo, setUndo] = useState('');
  return <section className="smg-panel"><h3><History size={19} /> Extrato de XP</h3>
    {!records.length && <p className="smg-muted">Os lançamentos desta temporada vão aparecer aqui.</p>}
    <ul className="smg-xp-history">{records.map((entry) => {
      const date = new Date(entry.createdAt);
      return <li key={entry.id}><div className="smg-split"><div>
        <span className="smg-muted">{Number.isFinite(date.getTime()) && dateFormat.format(date)} · {entry.sourceLabel || 'Ajuste'}{entry.undone && ' · Estornado'}</span>
        {entry.reason && <p>{entry.reason}</p>}</div>
        <strong className={entry.amount < 0 ? 'smg-text-warn' : 'smg-text-good'}>{entry.amount > 0 && '+'}{entry.amount} XP</strong></div>
        {service && entry.source === 'manual' && !entry.undone && (undo === entry.id ?
          <ActionForm onAction={() => undoStudentXp({ ...service, recordId: entry.id })} onSuccess={() => { setUndo(''); refresh(); }}>
            <div className="smg-actions"><ActionButton type="submit">Confirmar estorno</ActionButton><ActionButton onClick={() => setUndo('')}>Cancelar</ActionButton></div>
          </ActionForm> : <button className="smg-link" type="button" onClick={() => setUndo(entry.id)}><Undo2 size={14} /> Estornar</button>)}
      </li>;
    })}</ul>
  </section>;
}

export default function SeasonXp({ api, technical, student, season, user, db, store }) {
  const [selection, select] = useState('');
  const resource = useManagementResource(api, { section: 'xp', ...(technical && selection && { studentId: selection }) }, Boolean(api));
  const rows = technical ? resource.data?.ranking : null;
  const person = technical ? rows?.find((row) => row.id === selection) || rows?.[0] : student;
  const service = technical && person ? { store, db, seasonId: season.id, studentId: person.id, user } : null;
  return <section className="smg smg-xp" aria-label={technical ? 'Painel do técnico' : 'Progresso individual'}>
    <header className="smg-title"><Trophy size={26} /><div><h2>{technical ? 'XP da equipe' : 'Meu XP'}</h2>
      <p>{technical ? 'Selecione um integrante para ver o extrato ou registrar um ajuste.' : 'Acompanhe seu nível e as entregas que renderam pontos.'}</p>
    </div></header>
    {api ? <ResourceState resource={resource} /> : <p className="smg-notebox">Acesse com a conta autenticada para abrir o extrato.</p>}
    <div className={'smg-grid' + (technical ? ' smg-xp-coach' : '')}>
      {rows && <section className="smg-panel">
        <h3><LockKeyhole size={18} /> Classificação privada</h3>
        <p className="smg-muted">Visível apenas para o técnico responsável. Empates compartilham a posição.</p>
        {!rows.length && <p>Cadastre um integrante ativo para começar.</p>}
        <ol className="smg-xp-ranking">{rows.map((row) => <li key={row.id}>
          <button type="button" aria-pressed={person?.id === row.id} onClick={() => select(row.id)}>
            <span>{row.place}º</span><span><strong>{row.name}</strong><small>{xpProgress(row.xp).level}</small></span>
            <b>{row.xp.toLocaleString('pt-BR')} XP</b><ArrowUpRight size={15} />
          </button>
        </li>)}</ol>
      </section>}
      {person && <div className="smg" key={person.id}>
        <section className="smg-panel">
          <Balance name={person.name} value={resource.data?.xp ?? person.xp} />
          <p className="smg-muted">Cada participante recebe +{TASK_XP} XP na primeira aprovação da tarefa no Kanban. As ocorrências são acompanhadas em Convivência.</p>
          {service && <AdjustXp service={service} refresh={resource.refresh} />}
        </section>
        {technical && resource.data && <Statement records={resource.data.records} service={service} refresh={resource.refresh} />}
      </div>}
      {!technical && resource.data && (resource.data.statementReady===false ? <p className="smg-notebox">Seu saldo está disponível. O extrato detalhado ainda precisa ser habilitado pelo técnico.</p> : <Statement records={resource.data.records} />)}
    </div>
  </section>;
}
