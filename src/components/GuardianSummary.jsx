import { BookOpen, ClipboardCheck, CalendarDays, Lightbulb, Target } from 'lucide-react';
import { showDay } from '../utils/seasonManagement';
import './GuardianPortal.css';
export function portalTime(value){
 try{const date=typeof value?.toDate==='function'?value.toDate():value?new Date(value):null;return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(date):'Data ainda não confirmada';}catch{return 'Data ainda não confirmada';}
}
export default function GuardianSummary({summary,demo=false}){
 if(!summary)return null;
 return <section className="ng-panel guardian-summary" aria-label="Resumo de acompanhamento">
  <p className="ng-eyebrow">{demo?'Demonstração fictícia':'Acompanhamento individual reservado'}</p>
  <h2>{summary.displayName} · Minha jornada na New Gears</h2>
  <p>Período: {showDay(summary.periodStart)} a {showDay(summary.periodEnd)} · atualizado pelo técnico em {portalTime(summary.updatedAt)}.</p>
  <p className="ng-status-note">Resumo revisado pelo técnico. Não é um boletim oficial, ranking ou painel disciplinar; não atualiza automaticamente.</p>
  <div className="guardian-summary__metrics">
   <article><ClipboardCheck size={22}/><h3>Tarefas no período</h3><strong>{summary.tasksDone===null?'Não informado':summary.tasksDone+' / '+summary.tasksTotal}</strong><p>Concluídas no período / tarefas acompanhadas.</p></article>
   <article><CalendarDays size={22}/><h3>Constância de presença</h3><strong>{summary.attendancePresent===null?'Não informado':summary.attendancePresent+' / '+summary.attendanceTotal}</strong><p>Presenças / registros não dispensados no período. Faltas justificadas não reduzem este indicador.</p></article>
  </div>
  <div className="guardian-summary__notes">{[
   [BookOpen,'Aprendizagens',summary.learning],[Lightbulb,'Desenvolvimento pessoal',summary.development],
   [ClipboardCheck,'Avaliações e feedback',summary.assessment],[Target,'Próximos passos',summary.nextStep],
  ].map(([Icon,title,value])=><article key={title}><h3><Icon size={17}/>{title}</h3><p>{value||'Ainda não informado neste resumo.'}</p></article>)}</div>
 </section>;
}
