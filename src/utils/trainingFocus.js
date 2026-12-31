import { TRAINING_BLOCKS } from './seasonManagement.js';
import { TRAINING_EVIDENCE_WINDOWS } from './trainingAssessment.js';

export function selectFocusTask(tasks, student, roster=[]) {
  if (!student?.id) return null;
  const own = (task) => Array.isArray(task.participants)
    ? task.participants.some(person => person?.id === student.id)
    : typeof task.author === 'string' && typeof student.name === 'string' && roster.filter(person=>person?.name===student.name).length===1 && task.author.split(',').map(v=>v.trim()).includes(student.name);
  const rank = task => task.block && !task.block.resolvedAt ? 3 : task.status==='doing' ? 0 : task.status==='todo' ? 1 : 2;
  return (Array.isArray(tasks) ? tasks : []).filter(task=>task?.id && ['todo','doing','review'].includes(task.status) && own(task)).sort((a,b)=>rank(a)-rank(b))[0] || null;
}

export function focusTrainingState({ time, scheduled, record, confirmed }) {
  const validTime = typeof time==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
  const block = scheduled && validTime ? TRAINING_BLOCKS.find(item=>time>=item.start && time<item.end) : null;
  const next = scheduled && validTime ? TRAINING_BLOCKS.find(item=>time<item.start) : null;
  const evidence = TRAINING_EVIDENCE_WINDOWS.map(item=>({...item, state: !confirmed || !scheduled || !validTime ? 'unknown' : record?.evidence?.[item.id] ? 'confirmed' : time < item.start ? 'upcoming' : time < item.end ? 'open' : 'missed'}));
  return {block,next,evidence,submitted:confirmed && Boolean(record?.presentation),started:scheduled && validTime && time>=TRAINING_BLOCKS[0].start,ended:scheduled && validTime && time>=TRAINING_BLOCKS.at(-1).end};
}
