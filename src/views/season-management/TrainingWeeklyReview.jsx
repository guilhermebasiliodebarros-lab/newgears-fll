import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { addCalendarDays, showDay } from '../../utils/seasonManagement';
import { mondayOf, TRAINING_DECISIONS } from '../../utils/trainingAssessment';
import { isActiveStudent } from '../../utils/teamProcesses';
import { rubricTotal, RUBRIC_CHECKS, RUBRIC_CRITERIA, RUBRIC_LEVELS, weeklyReviewLabel } from '../../utils/trainingReview';
import { ActionButton, ActionForm } from './ManagementControls';

function ReviewWeeks({ assessment, startDate, selectWeek }) {
  const { week, end, today } = assessment;
  const latest = addCalendarDays(mondayOf(today), -7);
  return <div className="smg-split">
    <p className="smg-muted">{showDay(week)} a {showDay(end)}</p>
    <div className="smg-actions">
      <ActionButton disabled={week <= mondayOf(startDate)} onClick={() => selectWeek(addCalendarDays(week, -7))}>Semana anterior</ActionButton>
      <ActionButton disabled={week >= latest} onClick={() => selectWeek(addCalendarDays(week, 7))}>Semana seguinte</ActionButton>
    </div>
  </div>;
}

function ReviewResult({ review }) {
  const { grade } = review;
  return <div className="smg-assessment-card">
    <h5>{weeklyReviewLabel(review)} <strong className="smg-text-good">+{grade.xp} XP</strong></h5>
    <dl className="smg-rubric-breakdown">
      {RUBRIC_CRITERIA.map(({ id, label }) => {
        const level = RUBRIC_LEVELS[grade.ratings[id]];
        return <div key={id}><dt>{label}</dt><dd>{level.label} · {level.xp} XP</dd></div>;
      })}
      {RUBRIC_CHECKS.filter(({ id }) => grade.checks.includes(id)).map(({ id, label, xp }) =>
        <div key={id}><dt>{label}</dt><dd>+{xp} XP</dd></div>)}
    </dl>
    {grade.feedback && <p className="smg-preline">{grade.feedback}</p>}
  </div>;
}

function RubricForm({ write, refresh }) {
  const [ratings, setRatings] = useState({});
  const [checks, setChecks] = useState([]);
  return <ActionForm onAction={(form) => write('training-week-grade', {
    ratings, checks, decision: form.get('decision'), feedback: form.get('feedback'),
  })} onSuccess={refresh}>
    <div className="smg-rubric-grid">
      {RUBRIC_CRITERIA.map(({ id, label, detail }) =>
        <label key={id}>{label}
          <small>{detail}</small>
          <select aria-label={label} name={id} required value={ratings[id] || ''} onChange={(event) => setRatings({ ...ratings, [id]: event.target.value })}>
            <option value="">Escolher nível</option>
            {Object.entries(RUBRIC_LEVELS).map(([value, level]) => <option key={value} value={value}>{level.label} · {level.xp} XP</option>)}
          </select>
        </label>)}
    </div>
    <div className="smg-stack" role="group" aria-label="Itens adicionais da rubrica">
      {RUBRIC_CHECKS.map(({ id, label, xp }) => <label key={id} className="smg-checkbox">
        <input name={id} type="checkbox" checked={checks.includes(id)}
          onChange={(event) => setChecks(event.target.checked ? [...checks, id] : checks.filter((checked) => checked !== id))} />
        {label} · +{xp} XP
      </label>)}
    </div>
    <label>Resultado da revisão
      <select name="decision" aria-label="Resultado da revisão" defaultValue="validated">
        {Object.entries(TRAINING_DECISIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <label>Devolutiva para o aluno (opcional)<textarea name="feedback" rows={2} maxLength={500} /></label>
    <div className="smg-split">
      <output aria-live="polite" className="smg-rubric-total">{rubricTotal(ratings, checks)} XP na avaliação</output>
      <ActionButton primary type="submit"><ClipboardCheck size={16} /> Finalizar e lançar XP</ActionButton>
    </div>
  </ActionForm>;
}

function ReviewRow({ api, simulation, refresh, week, studentId, name, review, records, active, Details }) {
  const write = (action, input) => api.write({ action, week, studentId, simulation, ...input });
  const hasWork = records.length > 0;
  return <details className="smg-detail">
    <summary>{name} · {weeklyReviewLabel(review)}{review?.grade ? ' · +' + review.grade.xp + ' XP' : ''}</summary>
    {records.map((record) => <details className="smg-detail" key={record.id}>
      <summary>Treino de {showDay(record.date)}</summary>
      <Details {...{ api, simulation, record }} />
    </details>)}
    {!hasWork && <p className="smg-muted">Nenhuma avaliação diária entregue para essa semana.</p>}
    {review?.grade ? <ReviewResult review={review} /> : active && <>
      {review?.status === 'absent' ? <ActionForm onAction={() => write('training-week-release')} onSuccess={refresh}>
        <ActionButton primary type="submit">Liberar reposição</ActionButton>
      </ActionForm> : <>
        <ActionForm onAction={() => write('training-week-absent')} onSuccess={refresh}>
          <ActionButton type="submit">Registrar falta</ActionButton>
        </ActionForm>
        {(hasWork || review?.status === 'released') && <RubricForm {...{ write, refresh }} />}
      </>}
    </>}
  </details>;
}

export function CoachWeeklyReview({ api, assessment, students, startDate, simulation, selectWeek, refresh, Details }) {
  const active = new Map(students.filter(isActiveStudent).map((person) => [person.id, person]));
  const byStudent = new Map(assessment.reviews.map((review) => [review.studentId, { name: review.studentName, review, records: [] }]));
  for (const record of assessment.previous) {
    if (!byStudent.has(record.studentId)) byStudent.set(record.studentId, { name: record.studentName, records: [] });
    byStudent.get(record.studentId).records.push(record);
  }
  const rows = [...byStudent].sort(([, a], [, b]) => Number(Boolean(a.review?.grade)) - Number(Boolean(b.review?.grade)) || a.name.localeCompare(b.name, 'pt-BR'));
  const makeups = assessment.makeups.filter((item) => item.week !== assessment.week && active.has(item.studentId));
  const options = [...active.values()].filter((person) => !byStudent.has(person.id));
  return <section className="smg-assessment-card" aria-label="Revisão semanal">
    <h4>Revisão semanal</h4>
    <p className="smg-muted">Avalie uma vez por aluno e semana. Peça que explique a pesquisa com as próprias palavras, abra a fonte e mostre como aplicou o que descobriu.</p>
    <ReviewWeeks {...{ assessment, startDate, selectWeek }} />
    {makeups.length > 0 && <div className="smg-assessment-card"><h5>Reposições de outras semanas</h5>
      <ul className="smg-stack">{makeups.map((item) => <li className="smg-split" key={item.id}>
        <span>{item.studentName} · {showDay(item.week)} · {weeklyReviewLabel(item)}</span>
        <ActionButton onClick={() => selectWeek(item.week)}>Abrir revisão de {showDay(item.week)}</ActionButton>
      </li>)}</ul>
    </div>}
    {rows.length > 0 ? <ul className="smg-stack">{rows.map(([studentId, data]) => <li key={studentId}>
      <ReviewRow {...{ api, simulation, refresh, studentId, Details }} {...data}
        week={assessment.week} active={active.has(studentId)} name={active.get(studentId)?.name || data.name} />
    </li>)}</ul> : <p className="smg-muted">Nenhuma avaliação entregue nessa semana.</p>}
    {assessment.end >= startDate && options.length > 0 && <details className="smg-detail">
      <summary>Registrar falta de aluno sem entrega</summary>
      <ActionForm onAction={(form) => api.write({ action: 'training-week-absent', week: assessment.week, studentId: form.get('studentId'), simulation })} onSuccess={refresh}>
        <label>Aluno para reposição<select name="studentId" required defaultValue=""><option value="">Selecionar</option>
          {options.map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}
        </select></label>
        <ActionButton type="submit">Registrar falta</ActionButton>
      </ActionForm>
    </details>}
  </section>;
}

export function StudentWeeklyReview({ api, assessment, startDate, simulation, selectWeek, Details }) {
  const review = assessment.reviews[0];
  const makeups = assessment.makeups.filter((item) => item.week !== assessment.week);
  return <section className="smg-assessment-card" aria-label="Minhas avaliações semanais">
    <h4>Minhas avaliações semanais</h4>
    <ReviewWeeks {...{ assessment, startDate, selectWeek }} />
    {makeups.map((item) => <button type="button" className="smg-link" key={item.id} onClick={() => selectWeek(item.week)}>
      {weeklyReviewLabel(item)} · Semana de {showDay(item.week)}
    </button>)}
    {review?.grade ? <ReviewResult review={review} /> : (
      <p className="smg-notebox">{review ? weeklyReviewLabel(review) : assessment.previous.length ? 'Aguardando revisão' : 'Nenhuma avaliação entregue nessa semana.'}</p>
    )}
    {assessment.previous.map((record) => <details className="smg-detail" key={record.id}>
      <summary>Treino de {showDay(record.date)}{record.review ? ' · ' + TRAINING_DECISIONS[record.review.decision] : ''}</summary>
      <Details {...{ api, simulation, record }} />
    </details>)}
  </section>;
}
