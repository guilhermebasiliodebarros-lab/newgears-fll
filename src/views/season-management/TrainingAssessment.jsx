import { useState } from 'react';
import { Camera, ClipboardCheck, Clock3 } from 'lucide-react';
import { readInlineMedia } from '../../utils/inlineMedia';
import { addCalendarDays, TRAINING_PRESENTATION } from '../../utils/seasonManagement';
import { isActiveStudent } from '../../utils/teamProcesses';
import { mondayOf, TRAINING_ACTIVITY, TRAINING_CONTACT_STATUSES, TRAINING_DECISIONS, TRAINING_EVIDENCE_WINDOWS, TRAINING_PHOTO_MAX, trainingTime, withinTrainingWindow } from '../../utils/trainingAssessment';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';
import { demoTrainingTimes } from './demoStore';
import { CoachDailyReview, StudentDailyReview } from './DailyTrainingReview';
import { CoachWeeklyReview, StudentWeeklyReview } from './TrainingWeeklyReview';

const range = ({ start, end }) => start + '–' + end;
const evidenceAnchor = (id) => 'evidencia-treino-' + id;
const presentationGuides = {
  practical: {
    startingPoint: 'Qual era o ponto de partida?',
    delivered: 'O que você montou, mudou ou testou?',
    learned: 'O que você observou e qual registro mostra isso?',
    hint: 'Se você começou hoje, mostre o esboço, as peças separadas ou a primeira montagem. Um teste que falhou também pode explicar sua próxima decisão.',
  },
  research: {
    startingPoint: 'Que pergunta você queria responder?',
    delivered: 'O que você leu, pesquisou ou com quem falou?',
    learned: 'O que descobriu ou que resposta está esperando?',
    hint: 'Cite o artigo ou a conversa e explique o que entendeu. Se enviou uma pergunta, você pode mostrar o trecho relevante da mensagem e dizer o que aguarda.',
  },
};
export default function TrainingAssessment({ api, date, time, technical, students, startDate, simulation, setDemoClock, queue, overdueReviews }) {
  const [week, selectWeek] = useState('');
  const latest = addCalendarDays(mondayOf(date), -7);
  const resource = useManagementResource(api, { section: 'training-assessment', week: week <= latest ? week : '', simulation, day: date }, Boolean(api && startDate));
  const assessment = resource.data;

  return <section id="avaliacao-do-treino" tabIndex={-1} className="smg-panel smg-assessment" aria-label="Avaliação do treino">
    <div className="smg-split">
      <div><h3><ClipboardCheck size={19} /> Avaliação do treino</h3><p className="smg-muted">{technical ? 'Avalie o treino anterior pela manhã e confira as apresentações de hoje das 11h às 11h20.' : 'Revise o trabalho de ontem das 09h30 às 09h50. Apresente o trabalho de hoje ao técnico das 11h às 11h20.'}</p></div>
      {setDemoClock && <label className="smg-select">Horário da avaliação na simulação
        <select value={simulation} onChange={(event) => { setDemoClock(event.target.value); selectWeek(''); }}>{demoTrainingTimes.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select>
      </label>}
    </div>
    {!startDate && <p className="smg-callout">A data do primeiro treino ainda está em aberto.</p>}
    {startDate && !api && <p className="smg-callout">As evidências e avaliações ficam disponíveis pelo acesso autenticado da equipe.</p>}
    {api && startDate && (technical
      ? <CoachDailyReview {...{ api, time, simulation, students, queue }} pending={overdueReviews} today={date} Details={PresentationDetails} />
      : <StudentDailyReview {...{ api, simulation, startDate }} today={date} />)}
    <ResourceState resource={resource} />
    {assessment && (technical
      ? <CoachAssessment {...{ api, assessment, students, startDate, simulation, selectWeek }} refresh={resource.refresh} />
      : <StudentAssessment {...{ api, assessment, time, simulation, startDate, selectWeek }} refresh={resource.refresh} />)}
  </section>;
}

function StudentAssessment({ api, assessment, time, simulation, startDate, selectWeek, refresh }) {
  const record = assessment.current[0];
  const complete = TRAINING_EVIDENCE_WINDOWS.every(({ id }) => record?.evidence[id]);
  const open = withinTrainingWindow(time, TRAINING_PRESENTATION);
  const released = assessment.makeups.some((item) => item.status === 'released');
  const waiting = !assessment.reviews.length && assessment.previous.some((item) => !item.review);
  return <>
    {released && <p className="smg-callout"><ClipboardCheck size={18} aria-hidden="true" /> Sua reposição foi liberada. Combine a apresentação com o técnico para concluir sua avaliação.</p>}
    {!released && waiting && <p className="smg-callout"><ClipboardCheck size={18} aria-hidden="true" /> Você tem trabalho para apresentar. Separe seus registros e prepare-se para explicar o que fez e o próximo passo.</p>}
    {assessment.scheduled ? <>
      <div className="smg-grid">
        {TRAINING_EVIDENCE_WINDOWS.map((block) => {
          const entry = record?.evidence[block.id];
          return <div key={block.id} id={evidenceAnchor(block.id)} className="smg-assessment-card">
            <h4>{block.title} <span>{range(block)}</span></h4>
            {entry ? <Evidence entry={entry} {...{ api, record, block, simulation }} /> : (
              withinTrainingWindow(time, block)
                ? <EvidenceForm key={assessment.today + '/' + block.id} {...{ api, simulation, block, refresh }} date={assessment.today} />
                : <p className="smg-muted">{time < block.start ? 'Disponível no horário do bloco.' : 'O horário do bloco terminou.'}</p>
            )}
          </div>;
        })}
      </div>
      <div className="smg-assessment-card">
        <h4>Minha apresentação <span>{range(TRAINING_PRESENTATION)}</span></h4>
        {record?.presentation ? <><p className="smg-text-good">Roteiro entregue às {trainingTime(record.presentation.at)}.</p>
          <p>{record.presentedAt ? 'Apresentação confirmada pelo técnico.' : 'Use o roteiro para apresentar ao técnico e aponte as evidências que ajudam a explicar seu trabalho.'}</p>
          <PresentationSummary presentation={record.presentation} />
          <PresentationEvidence record={record} />
        </> : <>
          <p className="smg-muted">Prepare um roteiro curto com o objetivo, o que você fez, o que observou e o próximo passo. Depois, explique ao técnico com suas próprias palavras.</p>
          {!complete && <p className="smg-text-warn">Os dois registros com foto ou captura são exigidos para enviar a apresentação.</p>}
          {open && complete && <PresentationForm key={assessment.today} {...{ api, simulation, refresh, record }} date={assessment.today} />}
          {!open && <p className="smg-muted">{time < TRAINING_PRESENTATION.start ? 'O formulário abre às 11h.' : 'O envio de hoje encerrou às 11h20.'}</p>}
        </>}
      </div>
    </> : <p className="smg-muted">Hoje está fora da escala de treino.</p>}
    <StudentWeeklyReview {...{ api, assessment, startDate, simulation, selectWeek }} Details={PresentationDetails} />
  </>;
}

function EvidenceForm({ api, simulation, block, date, refresh }) {
  const [id] = useState(() => crypto.randomUUID());
  const [activity, setActivity] = useState('research');
  return <ActionForm onAction={async (form) => {
    const photo = await readInlineMedia(form.get('photo'), { maximumLength: TRAINING_PHOTO_MAX, encodeJpeg: true });
    return api.write({ action: 'training-evidence', id, date, block: block.id, activity, simulation, text: form.get('text'), source: form.get('source'), photo });
  }} onSuccess={refresh}>
    <label>Atividade<select name="activity" aria-label="Atividade" value={activity} onChange={(event) => setActivity(event.target.value)}>
      {Object.entries(TRAINING_ACTIVITY).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select></label>
    <label>O que você está fazendo e o que já encontrou?<textarea name="text" required minLength={12} maxLength={500} rows={2} /></label>
    <label>Fonte ou contato <input name="source" maxLength={500} minLength={activity === 'research' ? 4 : undefined} required={activity === 'research'} placeholder="Título, link ou canal do contato" /></label>
    <label>Foto ou captura do trabalho em andamento<input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
    <small>Mostre o protótipo, o caderno, o teste ou um trecho relevante da fonte ou da conversa. O sistema grava o horário em que recebe o registro.</small>
    <ActionButton primary type="submit"><Camera size={16} /> Registrar evidência</ActionButton>
  </ActionForm>;
}

function PresentationForm({ api, date, simulation, refresh, record }) {
  const [id] = useState(() => crypto.randomUUID());
  const [track, setTrack] = useState(record.evidence.second.activity);
  const [contactStatus, setContactStatus] = useState('');
  const guide = presentationGuides[track];
  return <ActionForm onAction={(form) => api.write({ action: 'training-submit', date, id, simulation, ...Object.fromEntries(form) })} onSuccess={refresh}>
    <label>Atividade principal da apresentação<select name="track" value={track} onChange={(event) => setTrack(event.target.value)}>
      {Object.entries(TRAINING_ACTIVITY).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select></label>
    <small>{guide.hint}</small>
    <PresentationEvidence record={record} />
    <label>{guide.startingPoint}<input name="startingPoint" required minLength={3} maxLength={240} /></label>
    <label>{guide.delivered}<textarea name="delivered" rows={2} required minLength={3} maxLength={300} /></label>
    <label>{guide.learned}<textarea name="learned" rows={2} required minLength={3} maxLength={300} /></label>
    {track === 'research' && <>
      <label>Situação do contato (opcional)<select name="contactStatus" value={contactStatus} onChange={(event) => setContactStatus(event.target.value)}>
        <option value="">Sem contato para registrar</option>
        {Object.entries(TRAINING_CONTACT_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {contactStatus && <label>Registro do contato<textarea name="contactSummary" rows={2} required minLength={3} maxLength={400} placeholder="O que você perguntou ou qual resposta recebeu?" /></label>}
    </>}
    <label>Qual é o próximo passo?<textarea name="next" rows={2} required minLength={3} maxLength={300} /></label>
    <ActionButton primary type="submit">Entregar roteiro</ActionButton>
  </ActionForm>;
}

function PresentationEvidence({ record }) {
  const blocks = TRAINING_EVIDENCE_WINDOWS.filter((block) => record.evidence[block.id]);
  if (!blocks.length) return null;
  return <div className="smg-notebox">
    <strong>Registros que acompanham o roteiro</strong>
    <ul className="smg-stack">{blocks.map((block) => (
      <li key={block.id}>
        <a className="smg-link" href={'#' + evidenceAnchor(block.id)}>{block.title}</a> · {trainingTime(record.evidence[block.id].at)}
      </li>
    ))}</ul>
  </div>;
}

function PresentationSummary({ presentation }) {
  const guide = Object.hasOwn(presentationGuides, presentation.track) ? presentationGuides[presentation.track] : null;
  return <dl className="smg-assessment-summary">
    {guide && <>
      <dt>Atividade principal</dt><dd>{TRAINING_ACTIVITY[presentation.track]}</dd>
      <dt>{guide.startingPoint}</dt><dd>{presentation.startingPoint}</dd>
    </>}
    <dt>{guide?.delivered || 'Trabalho realizado'}</dt><dd>{presentation.delivered}</dd>
    <dt>{guide?.learned || 'Descoberta e verificação'}</dt><dd>{presentation.learned}</dd>
    {presentation.contact && <>
      <dt>{TRAINING_CONTACT_STATUSES[presentation.contact.status]}</dt><dd>{presentation.contact.summary}</dd>
    </>}
    <dt>Próximo passo</dt><dd>{presentation.next}</dd>
  </dl>;
}

function CoachAssessment({ api, assessment, students, startDate, simulation, selectWeek, refresh }) {
  const active = students.filter(isActiveStudent);
  const current = new Map(assessment.current.map((item) => [item.studentId, item]));
  return <div className="smg-stack">
      <section className="smg-assessment-card" aria-label="Apresentações de hoje">
        <h4><Clock3 size={17} aria-hidden="true" /> Apresentações de hoje</h4>
        {assessment.scheduled ? <ul className="smg-stack">{active.map((person) => {
          const record = current.get(person.id);
          return <li key={person.id}>
            {record ? <details className="smg-detail">
              <summary>{person.name} · {record.presentedAt ? 'Apresentou' : record.presentation ? 'Pronto para apresentar' : Object.keys(record.evidence).length + ' de 2 evidências'}</summary>
              <PresentationDetails {...{ api, simulation, record }} />
              {record.presentation && !record.presentedAt && <ActionForm onAction={() => api.write({ action: 'training-presented', studentId: person.id, date: record.date, simulation })} onSuccess={refresh}>
                <ActionButton primary type="submit">Confirmar apresentação</ActionButton>
              </ActionForm>}
            </details> : <p className="smg-notebox"><strong>{person.name}</strong> · Sem registro</p>}
          </li>;
        })}</ul> : <p className="smg-muted">Hoje está fora da escala de treino.</p>}
      </section>
      <CoachWeeklyReview {...{ api, assessment, students, startDate, simulation, selectWeek, refresh }} Details={PresentationDetails} />
    </div>;
}

function PresentationDetails({ record, api, simulation }) {
  return <>
    {TRAINING_EVIDENCE_WINDOWS.map((block) => record.evidence[block.id] && <div className="smg-assessment-evidence" key={block.id}>
      <strong>{block.title}</strong>
      <Evidence {...{ api, simulation, block, record }} entry={record.evidence[block.id]} />
    </div>)}
    {record.presentation && <PresentationSummary presentation={record.presentation} />}
    {record.review && <div className="smg-notebox"><strong>{TRAINING_DECISIONS[record.review.decision]}</strong><p>{record.review.question}</p><p>{record.review.explanation}</p></div>}
  </>;
}

function Evidence({ api, record, block, entry, simulation }) {
  const [visible, setVisible] = useState(false);
  const photo = useManagementResource(api, { section: 'training-photo', date: record.date, studentId: record.studentId, block: block.id, simulation }, visible);
  return <div className="smg-assessment-evidence">
    <p><time dateTime={entry.at}>{trainingTime(entry.at)}</time> · {TRAINING_ACTIVITY[entry.activity]}</p>
    <p>{entry.text}</p>
    {entry.source && <p>Fonte ou contato · {entry.source}</p>}
    <ActionButton aria-expanded={visible} onClick={() => setVisible(!visible)}><Camera size={15} /> {visible ? 'Ocultar foto' : 'Ver foto'}</ActionButton>
    {visible && <><ResourceState resource={photo} />{photo.data?.photo && <img src={photo.data.photo} alt={'Evidência do trabalho às ' + trainingTime(entry.at)} />}</>}
  </div>;
}
