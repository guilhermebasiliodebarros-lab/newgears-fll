import { useState } from 'react';
import { Bell } from 'lucide-react';
import { addCalendarDays, showDay } from '../../utils/seasonManagement';
import { dailyReviewPhase, dailyReviewStudents } from '../../utils/dailyTrainingReview';
import { TRAINING_DECISIONS } from '../../utils/trainingAssessment';
import { ActionButton, ResourceState } from './ManagementControls';
import { RubricForm, RubricResult } from './TrainingRubric';
import { useManagementResource } from './useManagementResource';

export function DailyReviewNotice({ pending, onOpen }) {
  const count = pending.reduce((total, day) => total + day.remaining, 0);
  return <div aria-live="polite">{count > 0 && <div className="smg-callout smg-callout--warn smg-split">
    <p><Bell size={17} className="inline" aria-hidden="true" /> <strong>{count} {count === 1 ? 'avaliação pendente' : 'avaliações pendentes'}</strong>
      <span> de treinos anteriores.</span></p>
    <ActionButton onClick={onOpen}>Ver avaliações pendentes</ActionButton>
  </div>}</div>;
}

function CompletedReview({ review }) {
  const status = review.grade.decision === 'retry' ? TRAINING_DECISIONS.retry : 'Avaliação concluída';
  return <RubricResult grade={review.grade} label={review.makeup ? status + ' em reposição' : status} />;
}

export function CoachDailyReview({ api, today, time, simulation, students, queue, pending, Details }) {
  const [chosen, choose] = useState('');
  const yesterday = addCalendarDays(today, -1);
  const days = queue.data?.days || [];
  const todayReview = days.find(({ date }) => date === yesterday);
  const date = days.some((day) => day.date === chosen) ? chosen : todayReview?.date || '';
  function openMakeup(day) {
    choose(day);
    const list = document.getElementById('detalhes-da-avaliacao-diaria');
    list?.scrollIntoView({ block: 'start' });
    list?.focus({ preventScroll: true });
  }
  const daily = useManagementResource(api, { section: 'training-daily-review', date, simulation }, Boolean(date && api));
  const phase = date ? dailyReviewPhase(date, today, time) : '';
  const studentsForDay = dailyReviewStudents(students, date);
  const people = new Map(studentsForDay.map(({ id, name }) => [id, { id, name, canGrade: true }]));
  const reviews = new Map(daily.data?.reviews.map((review) => [review.studentId, review]));
  for (const review of reviews.values()) {
    if (!people.has(review.studentId)) people.set(review.studentId, { id: review.studentId, name: review.studentName });
  }
  const records = new Map(daily.data?.records.map((record) => [record.studentId, record]));
  const roster = [...people.values()].sort((a, b) => Number(reviews.has(a.id)) - Number(reviews.has(b.id))
    || (a.name || '').localeCompare(b.name || '', 'pt-BR'));

  return <section id="avaliacao-diaria" tabIndex={-1} className="smg-assessment-card" aria-label="Avaliação do dia anterior">
    <h4>Avaliação do dia anterior <span>09h30–09h50</span></h4>
    <p className="smg-muted">Avalie o treino de ontem com a rubrica. Se o horário passou, escolha o treino pendente para repor a avaliação.</p>
    <ResourceState resource={queue} />
    {queue.data && !todayReview && <p className="smg-notebox">Ontem não houve treino na escala. Você pode usar este horário para reposições.</p>}
    {pending.length > 0 && <section className="smg-assessment-card" aria-label="Avaliações pendentes">
      <h5>Avaliações pendentes</h5>
      <ul className="smg-stack">{pending.map((day) => <li key={day.date} className="smg-split">
        <span>Treino de {showDay(day.date)} · {day.remaining} {day.remaining === 1 ? 'aluno' : 'alunos'}</span>
        <ActionButton onClick={() => openMakeup(day.date)}>Repor treino de {showDay(day.date)}</ActionButton>
      </li>)}</ul>
    </section>}
    {days.length > 0 && <label className="smg-select">Dia do treino avaliado
      <select aria-label="Dia do treino avaliado" value={date} onChange={(event) => choose(event.target.value)}>
        <option value="" disabled>Selecione um treino</option>
        {[...days].reverse().map((day) => <option value={day.date} key={day.date}>{showDay(day.date)}</option>)}
      </select>
    </label>}
    <div id="detalhes-da-avaliacao-diaria" tabIndex={-1} className="smg-stack">
      <ResourceState resource={daily} />
      {phase === 'upcoming' && <p className="smg-notebox">A avaliação de ontem abre às 09h30.</p>}
      {daily.data && date && <div className="smg-stack" key={date}>
        <h5>{phase === 'pending' ? 'Reposição' : 'Avaliação'} do treino de {showDay(date)}</h5>
        {!roster.length && <p className="smg-muted">Nenhum aluno ativo para avaliar neste treino.</p>}
        {roster.map((person) => {
          const review = reviews.get(person.id);
          const record = records.get(person.id);
          const status = review ? (review.grade.xp > 0 ? '+' : '') + review.grade.xp + ' XP' : 'Aguardando avaliação';
          return <details key={person.id} className="smg-detail">
            <summary>{person.name || 'Aluno'} · {status}</summary>
            {record ? <Details {...{ api, simulation, record }} /> : <p className="smg-muted">Nenhuma evidência foi enviada para este treino.</p>}
            {review ? <CompletedReview review={review} /> : person.canGrade && phase !== 'upcoming' &&
              <RubricForm onGrade={(input) => api.write({ action: 'training-day-grade', date, studentId: person.id, simulation, ...input })}
                refresh={() => { daily.refresh(); queue.refresh(); }} />}
          </details>;
        })}
      </div>}
    </div>
  </section>;
}

export function StudentDailyReview({ api, today, simulation, startDate }) {
  const [chosen, choose] = useState('');
  const yesterday = addCalendarDays(today, -1);
  const date = chosen && chosen <= yesterday ? chosen : yesterday;
  const enabled = Boolean(api && startDate && date >= startDate);
  const daily = useManagementResource(api, { section: 'training-daily-review', date, simulation }, enabled);
  if (!enabled) return null;
  return <section className="smg-assessment-card" aria-label="Minha avaliação diária">
    <h4>Minha avaliação diária <span>Treino de {showDay(date)}</span></h4>
    <label className="smg-select">Consultar outro treino
      <input aria-label="Consultar outro treino" type="date" value={date} min={startDate} max={yesterday}
        onChange={(event) => { if (event.target.value >= startDate && event.target.value <= yesterday) choose(event.target.value); }} />
    </label>
    <ResourceState resource={daily} />
    {daily.data && (daily.data.review ? <CompletedReview review={daily.data.review} />
      : <p className="smg-muted">Ainda não há avaliação finalizada para esse treino.</p>)}
  </section>;
}
