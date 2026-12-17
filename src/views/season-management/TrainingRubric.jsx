import { useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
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
    {grade.feedback && <p className="smg-preline">{grade.feedback}</p>}
  </div>;
}

export function RubricForm({ onGrade, refresh }) {
  const [ratings, setRatings] = useState({});
  const [checks, setChecks] = useState([]);
  return <ActionForm onAction={(form) => onGrade({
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
