import { Camera, CheckCircle2, CirclePause, Clock3, Flag, ListChecks, Target, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { selectFocusTask, focusTrainingState } from '../../utils/trainingFocus';
import { ActionButton, ResourceState } from './ManagementControls';
import './trainingFocus.css';

const evidenceLabels={unknown:'Não confirmado',confirmed:'Registrado',upcoming:'Mais tarde',open:'Registrar agora',missed:'Horário encerrado · confira com o técnico'};
const taskLabels={todo:'A fazer',doing:'Em andamento',review:'Aguardando revisão'};

export default function TrainingFocus({time, preview, simulation, demoTimes, onSimulationChange, scheduled, resource, student, students, tasks, closingAvailable, onExit, onTask, onKanban, onAssessment, onClosing}) {
  const heading=useRef(null);
  useEffect(()=>{heading.current?.focus();},[]);
  const task=selectFocusTask(tasks,student,students);
  // Never infer confirmation from drafts or a failed read. The existing assessment remains authoritative.
  const record=resource.data?.current?.find(item=>item.studentId===student?.id);
  const confirmed=Boolean(resource.data);
  const {block,next,evidence,submitted,started,ended}=focusTrainingState({time,scheduled,record,confirmed});
  const status = block ? block.title : !scheduled ? 'Treino não previsto' : !time ? 'Horário não disponível' : ended ? 'Treino encerrado' : 'Antes do treino';
  return <section className="ng-training-focus" aria-label="Modo foco do treino">
    <header className="ng-focus-top">
      <div><p className="ng-focus-overline"><Target size={18}/> Central de treino · {preview ? 'Simulação fictícia' : 'Minha rotina'}</p><h2 ref={heading} tabIndex={-1}>Modo foco do treino</h2><p>Uma atividade por vez. Faça, registre e confira.</p></div>
      <ActionButton onClick={onExit}><X size={17}/> Sair do modo foco</ActionButton>
    </header>
    {preview && <label className="smg-select">Horário no modo foco<select value={simulation} onChange={e=>onSimulationChange(e.target.value)}>{demoTimes.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}
    <section className="ng-focus-card ng-focus-time" aria-label="Bloco atual">
      <div><p className="ng-focus-overline"><Clock3 size={16}/> {preview ? 'Horário simulado' : 'Horário de Brasília'}</p><strong className="ng-focus-clock">{time || '—'}</strong></div>
      <div><h3>{block?.pause && <CirclePause size={18}/>}{status}</h3>{block && <p>{block.start}–{block.end} · {block.detail}</p>}{!started && scheduled && next && <p>Primeiro bloco às {next.start}.</p>}{block && next && <p className="smg-muted">A seguir às {next.start}: {next.title}.</p>}{ended && <p>Se ficou alguma pendência, converse com o técnico.</p>}</div>
    </section>
    <div className="ng-focus-grid">
      <section className="ng-focus-card" aria-label="Minha tarefa atual">
        <p className="ng-focus-overline"><Flag size={17}/> Minha responsabilidade</p>
        {task ? <><h3>{task.text}</h3><p className="smg-muted">{taskLabels[task.status]}{task.block && !task.block.resolvedAt ? ' · Existe um impedimento' : ''}</p>{task.completionCriteria && <p><strong>Como conferir:</strong> {task.completionCriteria}</p>}{task.block && !task.block.resolvedAt && <p className="smg-muted">Combine o próximo passo com o técnico.</p>}<ActionButton primary onClick={()=>onTask(task.id)}>Abrir minha tarefa</ActionButton></> : <><h3>Nenhuma tarefa individual aberta</h3><p>Combine com o técnico o que realizar, testar ou documentar. Não é necessário inventar uma tarefa.</p></>}
        <ActionButton onClick={onKanban}>Minhas tarefas</ActionButton>
      </section>
      <section className="ng-focus-card" aria-label="Minhas evidências de hoje">
        <h3><Camera size={19}/> Evidências de hoje</h3>
        <ResourceState resource={resource}/>
        {confirmed && scheduled ? <p>{evidence.filter(item=>item.state==='confirmed').length} de 3 fotos registradas no sistema.</p> : <p className="smg-muted">O status só pode ser confirmado pelo registro oficial do treino.</p>}
        <ol className="ng-focus-evidence">{evidence.map(item=><li key={item.id} data-state={item.state}><div><strong>{item.title}</strong><small>{item.start}–{item.end}</small></div><span>{item.state==='confirmed' && <CheckCircle2 size={16}/>} {evidenceLabels[item.state]}</span></li>)}</ol>
        <p className="smg-muted">Fotos reais do trabalho, sem rostos ou dados pessoais. Um rascunho local não conta como foto entregue.</p>
        <ActionButton primary onClick={onAssessment}>Abrir registros e fotos</ActionButton>
      </section>
    </div>
    <section className="ng-focus-card" aria-label="Fechamento do treino">
      <h3><ListChecks size={19}/> Fechar o treino no mesmo dia</h3>
      <ol className="ng-focus-steps"><li><strong>10h40–11h</strong><p>Organize as evidências, registre o resultado e envie o resumo do treino.{submitted && ' Resumo enviado e confirmado no sistema.'}</p></li><li><strong>11h–11h20</strong><p>Explique o trabalho ao técnico com suas próprias palavras. Não prepare uma fala decorada.</p></li></ol>
      <div className="smg-actions"><ActionButton primary onClick={onAssessment}>Abrir avaliação do treino</ActionButton>{closingAvailable && <ActionButton onClick={onClosing}>Abrir fechamento em 3 min</ActionButton>}</div>
    </section>
    <p className="smg-muted">Pausas, água e banheiro fazem parte do treino. O modo foco não registra tempo, não atribui XP e não altera sua avaliação.</p>
  </section>;
}
