import { useState } from 'react';
import { ArrowRight, ClipboardCheck } from 'lucide-react';
import { TRAINING_DECISIONS } from '../../utils/trainingAssessment';
import { rubricBreakdown, rubricTotal, RUBRIC_CHECKS, RUBRIC_CRITERIA, RUBRIC_LEVELS } from '../../utils/trainingReview';
import { ActionButton, ActionForm } from './ManagementControls';

export function RubricBreakdown({ items }) {
  return <dl className="smg-rubric-breakdown">{items.map(({ id, label, level, xp }) =>
    <div key={id}><dt>{label}</dt><dd>{level && level + ' · '}{xp} XP</dd></div>
  )}</dl>;
}

export function RubricResult({ grade, label }) {
  return <div className="smg-assessment-card">
    <h5>{label} <strong className="smg-text-good">{grade.xp > 0 && '+'}{grade.xp} XP</strong></h5>
    <RubricBreakdown items={rubricBreakdown(grade.ratings, grade.checks)} />
    {grade.question && <p><strong>Pergunta da avaliação</strong> {grade.question}</p>}
    {grade.feedback && <p className="smg-preline">{grade.feedback}</p>}
  </div>;
}

const shortLevels = { missing: 'Não demonstrou', below: 'Abaixo', expected: 'Esperado', above: 'Acima', exceeded: 'Superou' };

function ScoreButtons({ criterion: { id, label, detail }, rating, onChange }) {
  return <fieldset className="smg-score-card">
    <legend>{label}</legend>
    <small>{detail}</small>
    <div className="smg-score-options">
      {Object.entries(RUBRIC_LEVELS).map(([value, level]) => <label key={value} className="smg-score-option">
        <input type="radio" name={id} value={value} checked={rating === value} required
          aria-label={level.label + ' · ' + level.xp + ' XP'} onChange={() => onChange(value)} />
        <span><strong>{level.xp} XP</strong><small>{shortLevels[value]}</small></span>
      </label>)}
    </div>
  </fieldset>;
}

export function RubricForm({ onGrade, refresh, quick = false, nextStudent }) {
  const [ratings, setRatings] = useState({});
  const [checks, setChecks] = useState([]);
  return <ActionForm onAction={(form) => onGrade({
    ratings, checks, decision: form.get('decision'), feedback: form.get('feedback'),
    ...(quick && { question: form.get('question') }),
  })} onSuccess={(result, _form, submitter) => refresh(result, submitter?.value === 'next')}>
    {quick && <label>Pergunta curta (opcional)
      <input name="question" maxLength={240} placeholder="O que mudou no teste e como você conferiu?" />
    </label>}
    <div className={'smg-rubric-grid' + (quick ? ' smg-rubric-grid--quick' : '')}>
      {RUBRIC_CRITERIA.map((criterion) => {
        const { id, label, detail } = criterion;
        const select = (value) => setRatings((current) => ({ ...current, [id]: value }));
        return quick
          ? <ScoreButtons key={id} criterion={criterion} rating={ratings[id]} onChange={select} />
          : <label key={id}>{label}
            <small>{detail}</small>
            <select aria-label={label} name={id} required value={ratings[id] || ''} onChange={(event) => select(event.target.value)}>
              <option value="">Escolher nível</option>
              {Object.entries(RUBRIC_LEVELS).map(([value, level]) => <option key={value} value={value}>{level.label} · {level.xp} XP</option>)}
            </select>
          </label>;
      })}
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
      <div className="smg-actions">
        {nextStudent && <ActionButton primary type="submit" value="next"><ArrowRight size={16} /> Salvar e abrir próximo aluno</ActionButton>}
        <ActionButton primary={!nextStudent} type="submit" value="save"><ClipboardCheck size={16} /> Finalizar e lançar XP</ActionButton>
      </div>
    </div>
    {nextStudent && <small>Próximo na fila · {nextStudent}</small>}
  </ActionForm>;
}
