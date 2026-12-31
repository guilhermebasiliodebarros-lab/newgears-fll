import { useState } from 'react';
import { TrainingDraftNotice, PendingTrainingDraft } from './TrainingDraft';
import { useTrainingDraft, ensureTrainingOnline } from './useTrainingDraft';
import { Camera, ClipboardCheck, Clock3 } from 'lucide-react';
import { readInlineMedia } from '../../utils/inlineMedia';
import { addCalendarDays, showDay, TRAINING_PRESENTATION, TRAINING_SUBMISSION } from '../../utils/seasonManagement';
import { isActiveStudent } from '../../utils/teamProcesses';
import { mondayOf, TRAINING_ACTIVITY, TRAINING_DECISIONS, TRAINING_EVIDENCE_WINDOWS, TRAINING_PHOTO_MAX, TRAINING_ORAL_QUESTIONS, TRAINING_POLICY, trainingConsistency, trainingTime, withinTrainingWindow } from '../../utils/trainingAssessment';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';
import { DEMO_DAY } from './demoStore';
import TrainingFocus from './TrainingFocus';

const range = ({ start, end }) => start + '–' + end;
const demoTimes = [
  [DEMO_DAY + 'T11:15:00Z', '08h15 · primeiro registro'],
  [DEMO_DAY + 'T12:10:00Z', '09h10 · pausa'],
  [DEMO_DAY + 'T13:15:00Z', '10h15 · segundo registro'],
  [DEMO_DAY + 'T13:50:00Z', '10h50 · envio do resumo'],
  [DEMO_DAY + 'T14:10:00Z', '11h10 · apresentação'],
  [addCalendarDays(mondayOf(DEMO_DAY), 7) + 'T10:00:00Z', 'Segunda seguinte · histórico'],
];

export default function TrainingAssessment({ api, date, technical, students, now, preview, startDate, onNavigate, attendanceSessions = [], draftScope, focus = false, focusProps }) {
  const [week, selectWeek] = useState('');
  const [demoNow, setDemoNow] = useState(demoTimes[1][0]);
  const simulation = preview ? demoNow : undefined;
  const resource = useManagementResource(api, { section: 'training-assessment', week, simulation, day: date }, Boolean(api && startDate));
  const assessment = resource.data;
  const instant = simulation || now || assessment?.now;
  const time = instant ? trainingTime(instant) : '';

  return <>{focus && !technical && <TrainingFocus {...focusProps} {...{time,preview,simulation,demoTimes,resource}} scheduled={focusProps.scheduled && (assessment?.scheduled ?? true)} onSimulationChange={value=>{setDemoNow(value);selectWeek('');}}/>}<section hidden={focus} id="avaliacao-do-treino" tabIndex={-1} className="smg-panel smg-assessment ng-focus-standard-assessment" aria-label="Avaliação do treino">
    <div className="smg-split">
      <div><h3><ClipboardCheck size={19} /> Avaliação do treino</h3><p className="smg-muted">{technical ? 'Leia os resumos enviados entre 10h40 e 11h. Das 11h às 11h20, confira a explicação oral e registre a avaliação e o XP.' : 'Envie o resumo entre 10h40 e 11h. Das 11h às 11h20, explique ao técnico o que fez hoje, com suas próprias palavras.'}</p></div>
      {preview && <label className="smg-select">Horário da avaliação na simulação
        <select value={demoNow} onChange={(event) => { setDemoNow(event.target.value); selectWeek(''); }}>{demoTimes.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
      </label>}
    </div>
    <section className="smg-assessment-card" aria-label="Roteiro padrão de apresentação">
      <h4>O que apresentar todos os dias</h4>
      <p className="smg-muted">Registre três fotos verdadeiras em momentos diferentes do treino; explique o que fez, e não apenas uma pesquisa copiada. Não é necessário que o teste dê certo: o que importa é mostrar a tentativa e a aprendizagem.</p>
      <ol className="smg-rule-list smg-rule-list--numbered">{TRAINING_ORAL_QUESTIONS.map(question => <li key={question}>{question}</li>)}</ol>
      <details className="smg-detail"><summary>Exemplo de apresentação completa</summary><p>Missão: melhorar a leitura do sensor de cor. Foto 1: montagem inicial e objetivo. Foto 2: sensor durante o teste e tabela parcial. Foto 3: tabela final e posição ajustada. Resultado: quatro de cinco leituras corretas; o próximo passo é repetir com outra iluminação. Explique qual parte foi feita por você.</p></details>
      <p className="smg-notebox"><strong>Compromisso da equipe</strong><br />{TRAINING_POLICY}</p>
    </section>
    {!startDate && <p className="smg-callout">A data do primeiro treino ainda está em aberto.</p>}
    {startDate && !api && <p className="smg-callout">As evidências e avaliações ficam disponíveis pelo acesso autenticado da equipe.</p>}
    <ResourceState resource={resource} />
    {!technical && resource.error && <>{TRAINING_EVIDENCE_WINDOWS.map(block=><PendingTrainingDraft key={block.id} scope={draftScope} kind={'evidence-'+block.id}/>)}<PendingTrainingDraft scope={draftScope} kind="presentation"/></>}
    {assessment && (technical
      ? <CoachAssessment {...{ api, assessment, students, startDate, simulation, selectWeek, time, onNavigate, attendanceSessions }} refresh={resource.refresh} />
      : <StudentAssessment {...{ api, assessment, time, simulation, draftScope }} refresh={resource.refresh} />)}
  </section></>;
}

function StudentAssessment({ api, assessment, time, simulation, refresh, draftScope }) {
  const record = assessment.current[0];
  const scope = draftScope ? {...draftScope, day:assessment.today} : null;
  const complete = TRAINING_EVIDENCE_WINDOWS.every(({ id }) => record?.evidence[id]);
  const open = withinTrainingWindow(time, TRAINING_SUBMISSION);
  const waiting = assessment.previous.some((item) => !item.review);
  const counted = TRAINING_EVIDENCE_WINDOWS.filter(({ id }) => record?.evidence[id]).length;
  return <>
    {waiting && <p className="smg-callout"><ClipboardCheck size={18} aria-hidden="true" /> Há uma avaliação anterior pendente de registro pelo técnico.</p>}
    {assessment.scheduled ? <>
      <p className="smg-muted"><strong>{counted} de 3 evidências registradas</strong> · fotos obrigatórias de início, desenvolvimento e resultado.</p>
      <div className="smg-evidence-grid">
        {TRAINING_EVIDENCE_WINDOWS.map((block) => {
          const entry = record?.evidence[block.id];
          return <div key={block.id} className="smg-assessment-card">
            <h4>{block.title} <span>{range(block)}</span></h4><p className="smg-muted">{block.prompt}</p>
            {entry ? <><Evidence entry={entry} {...{ api, record, block, simulation }} /><PendingTrainingDraft scope={scope} kind={'evidence-'+block.id} confirmedId={entry.id}/></> : (
              withinTrainingWindow(time, block)
                ? <EvidenceForm scope={scope} key={assessment.today + '/' + block.id + scope?.owner} {...{ api, simulation, block, refresh }} date={assessment.today} />
                : <><p className="smg-muted">{time < block.start ? 'Disponível no horário do bloco.' : 'O horário do bloco terminou.'}</p><PendingTrainingDraft scope={scope} kind={'evidence-'+block.id}/></>
            )}
          </div>;
        })}
      </div>
      <div className="smg-assessment-card">
        <h4>Enviar resumo para avaliação <span>{range(TRAINING_SUBMISSION)}</span></h4>
        {record?.presentation ? <><p className="smg-text-good">Resumo enviado às {trainingTime(record.presentation.at)}.</p><PendingTrainingDraft scope={scope} kind="presentation" confirmedId={record.presentation.id}/>
          <p>{record.review ? 'Avaliação: ' + TRAINING_DECISIONS[record.review.decision] : record.presentedAt ? 'Apresentação confirmada pelo técnico.' : 'Às 11h, explique com suas próprias palavras o que realizou e mostre as três evidências.'}</p></> : <>
          {!complete && <p className="smg-text-warn">Os três registros com foto são exigidos para enviar o resumo.</p>}
          {open && complete && <PresentationForm scope={scope} key={assessment.today + scope?.owner} {...{ api, simulation, refresh }} date={assessment.today} />}
          {!open && <><p className="smg-muted">{time < TRAINING_SUBMISSION.start ? 'O formulário abre às 10h40.' : 'O envio de hoje encerrou às 11h.'}</p><PendingTrainingDraft scope={scope} kind="presentation"/></>}
        </>}
      </div>
    </> : <p className="smg-muted">Hoje está fora da escala de treino.</p>}
    {record?.review && <div className="smg-notebox"><strong>Resultado de hoje: {TRAINING_DECISIONS[record.review.decision]}</strong><p>{record.review.explanation}</p></div>}
    {assessment.previous.length > 0 && <section className="smg-assessment-history" aria-label="Minhas avaliações da semana anterior">
      <h4>Minhas avaliações de {showDay(assessment.week)} a {showDay(assessment.end)}</h4>
      {assessment.previous.map((item) => <details className="smg-detail" key={item.date}>
        <summary>{showDay(item.date)} · {TRAINING_DECISIONS[item.review?.decision] || 'Aguardando revisão'}</summary>
        <PresentationDetails {...{ api, simulation }} record={item} />
      </details>)}
    </section>}
  </>;
}

function EvidenceForm({ api, simulation, block, date, refresh, scope }) {
  const draft = useTrainingDraft(scope,'evidence-'+block.id,{activity:'research',text:'',source:''});
  const activity=draft.fields.activity;
  return <><TrainingDraftNotice draft={draft} photo/><ActionForm onAction={async (form) => {
    draft.persist();ensureTrainingOnline();
    const photo = await readInlineMedia(form.get('photo'), { maximumLength: TRAINING_PHOTO_MAX, encodeJpeg: true });
    return api.write({ action: 'training-evidence', id: draft.requestId(), date, block: block.id, activity, simulation, text: form.get('text'), source: form.get('source'), photo });
  }} onSuccess={()=>{draft.clear();refresh();}}>
    <label>Atividade<select name="activity" aria-label="Atividade" value={activity} onChange={(event) => draft.change({activity:event.target.value})}>
      {Object.entries(TRAINING_ACTIVITY).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select></label>
    <label>O que você está fazendo e o que já encontrou?<textarea name="text" required minLength={12} maxLength={500} rows={2} value={draft.fields.text} onChange={e=>draft.change({text:e.target.value})} /></label>
    <label>Fonte consultada <input name="source" value={draft.fields.source} onChange={e=>draft.change({source:e.target.value})} maxLength={500} required={activity === 'research'} placeholder="Link, livro ou material consultado" /></label>
    <label>Foto do trabalho em andamento<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" capture="environment" required /></label>
    <small>Fotografe o trabalho que você produziu, sem rostos, nomes, dados pessoais ou senhas. Não use foto pronta da internet. O horário de envio é registrado pelo sistema.</small>
    <ActionButton primary type="submit"><Camera size={16} /> Registrar evidência</ActionButton>
  </ActionForm></>;
}

function PresentationForm({ api, date, simulation, refresh, scope }) {
  const draft=useTrainingDraft(scope,'presentation',{delivered:'',learned:'',next:''});
  return <><TrainingDraftNotice draft={draft}/><ActionForm onAction={(form) => {draft.persist();ensureTrainingOnline();return api.write({ action: 'training-submit', date, id:draft.requestId(), simulation, ...Object.fromEntries(form) });}} onSuccess={()=>{draft.clear();refresh();}}>
    <label>Qual era a sua missão e o que você fez na prática?<textarea name="delivered" rows={2} required minLength={12} maxLength={300} value={draft.fields.delivered} onChange={e=>draft.change({delivered:e.target.value})} /></label>
    <label>O que você descobriu, qual foi o resultado e como conferiu?<textarea name="learned" rows={2} required minLength={12} maxLength={300} value={draft.fields.learned} onChange={e=>draft.change({learned:e.target.value})} /></label>
    <label>O que não funcionou ou precisa melhorar? O que vai testar a seguir?<textarea name="next" rows={2} required minLength={12} maxLength={300} value={draft.fields.next} onChange={e=>draft.change({next:e.target.value})} /></label>
    <ActionButton primary type="submit">Enviar resumo</ActionButton>
  </ActionForm></>;
}

function CoachAssessment({ api, assessment, students, startDate, simulation, selectWeek, time, onNavigate, attendanceSessions, refresh }) {
  const active = students.filter(isActiveStudent);
  const current = new Map(assessment.current.map((item) => [item.studentId, item]));
  const earliest = mondayOf(startDate);
  const latest = addCalendarDays(mondayOf(assessment.today), -7);
  const consistency = active.map(person => ({ person, ...trainingConsistency({ studentId: person.id, sessions: attendanceSessions, records: assessment.consistencyRecords || [], today: assessment.today, startDate }) }));
  const alerts = consistency.filter(item => item.streak >= 2).sort((a, b) => b.streak - a.streak || a.person.name.localeCompare(b.person.name, 'pt-BR'));
  const previous = [...assessment.previous].sort((a, b) => Number(Boolean(a.review)) - Number(Boolean(b.review)) || a.date.localeCompare(b.date) || a.studentName.localeCompare(b.studentName, 'pt-BR'));

  return <>
    <section className="smg-assessment-card" aria-label="Acompanhamento de constância">
      <h4>Acompanhamento de constância</h4>
      <p className="smg-muted">Considera apenas semanas encerradas e treinos com presença ou atraso registrados na chamada. Entrega enviada e ainda não revisada não é pendência do aluno.</p>
      {alerts.length ? <ul className="smg-stack">{alerts.map(({ person, streak, weeks }) => <li className="smg-notebox" key={person.id}>
        <strong>{person.name} · {streak} semanas com pendências</strong>
        <p>{streak >= 3 ? 'Revisar permanência individualmente' : 'Alerta: conversar e combinar recuperação'}.</p>
        <p>Datas a conferir: {weeks.slice(-streak).flatMap(item => item.pending).map(showDay).join(', ')}.</p>
      </li>)}</ul> : <p className="smg-muted">{consistency.some(item => item.weeks.length) ? 'Nenhum alerta de duas ou três semanas.' : 'Ainda não há semanas encerradas com presença registrada para acompanhar.'}</p>}
    </section>
    <div className="smg-grid">
      <section className="smg-assessment-card" aria-label="Apresentações de hoje">
        <h4><Clock3 size={17} aria-hidden="true" /> Apresentações de hoje</h4>
        {assessment.scheduled ? <ul className="smg-stack">{active.map((person) => {
          const record = current.get(person.id);
          return <li key={person.id}>
            {record ? <details className="smg-detail">
              <summary>{person.name} · {record.review ? TRAINING_DECISIONS[record.review.decision] : record.presentedAt ? 'Apresentou' : record.presentation ? 'Resumo enviado' : TRAINING_EVIDENCE_WINDOWS.filter(({ id }) => record.evidence[id]).length + ' de 3 evidências'}</summary>
              <PresentationDetails {...{ api, simulation, record }} />
              {record.presentation && (time >= TRAINING_PRESENTATION.start
                ? <><ReviewForm {...{ api, record, simulation, refresh }} />{onNavigate && record.review && <div className="smg-actions"><ActionButton onClick={() => onNavigate('xp')}>Abrir XP da equipe</ActionButton></div>}</>
                : <p className="smg-muted">Leia o resumo agora. A avaliação oral começa às 11h.</p>)}
            </details> : <p className="smg-notebox"><strong>{person.name}</strong> · Sem registro</p>}
          </li>;
        })}</ul> : <p className="smg-muted">Hoje está fora da escala de treino.</p>}
      </section>
      <section className="smg-assessment-card" aria-label="Histórico de avaliações">
        <h4>Histórico de avaliações <span>{showDay(assessment.week)} a {showDay(assessment.end)}</span></h4>
        <p className="smg-muted">Consulte avaliações anteriores e regularize registros pendentes. Não é necessário adiar a apresentação para a semana seguinte.</p>
        <div className="smg-actions">
          <ActionButton disabled={assessment.week <= earliest} onClick={() => selectWeek(addCalendarDays(assessment.week, -7))}>Semana anterior</ActionButton>
          <ActionButton disabled={assessment.week >= latest} onClick={() => selectWeek(addCalendarDays(assessment.week, 7))}>Semana seguinte</ActionButton>
        </div>
        {previous.length ? <ul className="smg-stack">{previous.map((record) => <li key={record.date + '/' + record.studentId}>
          <details className="smg-detail">
            <summary>{record.studentName} · {showDay(record.date)} · {TRAINING_DECISIONS[record.review?.decision] || 'Aguardando revisão'}</summary>
            <PresentationDetails {...{ api, simulation, record }} />
            <ReviewForm {...{ api, record, simulation, refresh }} />
          </details>
        </li>)}</ul> : <p className="smg-muted">Nenhuma avaliação entregue nessa semana.</p>}
      </section>
    </div>
  </>;
}

function ReviewForm({ api, record, simulation, refresh }) {
  return <ActionForm onAction={(form) => api.write({ action: 'training-review', date: record.date, studentId: record.studentId, simulation, ...Object.fromEntries(form) })} onSuccess={refresh}>
              <label>Pergunta feita ao aluno<textarea name="question" required minLength={8} maxLength={400} rows={3} defaultValue={record.review?.question || TRAINING_ORAL_QUESTIONS.map((item, i) => (i + 1) + '. ' + item).join('\n')} /></label>
              <label>O que ele explicou ou demonstrou?<textarea name="explanation" required minLength={8} maxLength={500} rows={2} defaultValue={record.review?.explanation} /></label>
              <label>Resultado<select name="decision" aria-label="Resultado da avaliação" defaultValue={record.review?.decision || ''} required>
                <option value="">Selecionar resultado</option>
                {Object.entries(TRAINING_DECISIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></label>
              <ActionButton primary type="submit">Salvar avaliação</ActionButton>
            </ActionForm>;
}

function PresentationDetails({ record, api, simulation }) {
  return <>
    {TRAINING_EVIDENCE_WINDOWS.map((block) => record.evidence[block.id] && <div className="smg-assessment-evidence" key={block.id}>
      <strong>{block.title}</strong>
      <Evidence {...{ api, simulation, block, record }} entry={record.evidence[block.id]} />
    </div>)}
    {record.presentation && <dl className="smg-assessment-summary">
      <dt>Trabalho realizado</dt><dd>{record.presentation.delivered}</dd>
      <dt>Descoberta e verificação</dt><dd>{record.presentation.learned}</dd>
      <dt>Próximo passo</dt><dd>{record.presentation.next}</dd>
    </dl>}
    {record.review && <div className="smg-notebox"><strong>{TRAINING_DECISIONS[record.review.decision]}</strong><p>{record.review.question}</p><p>{record.review.explanation}</p></div>}
  </>;
}

function Evidence({ api, record, block, entry, simulation }) {
  const [visible, setVisible] = useState(false);
  const photo = useManagementResource(api, { section: 'training-photo', date: record.date, studentId: record.studentId, block: block.id, simulation }, visible);
  return <div className="smg-assessment-evidence">
    <p><time dateTime={entry.at}>{trainingTime(entry.at)}</time> · {TRAINING_ACTIVITY[entry.activity]}</p>
    <p>{entry.text}</p>
    {entry.source && <p>Fonte consultada · {entry.source}</p>}
    <ActionButton aria-expanded={visible} onClick={() => setVisible(!visible)}><Camera size={15} /> {visible ? 'Ocultar foto' : 'Ver foto'}</ActionButton>
    {visible && <><ResourceState resource={photo} />{photo.data?.photo && <img src={photo.data.photo} alt={'Evidência do trabalho às ' + trainingTime(entry.at)} />}</>}
  </div>;
}
