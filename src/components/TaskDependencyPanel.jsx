import { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, AlertTriangle, GitBranch, Link2, LockOpen, Users } from 'lucide-react';
import { buildTaskDependencyMap } from '../utils/taskDependencies';
import { taskParticipants } from '../utils/teamProcesses';
import { showDay } from '../utils/seasonManagement';
import { InterfaceButton } from './InterfacePrimitives';
import './TaskDependencyPanel.css';

const statuses={todo:'A fazer',doing:'Em andamento',review:'Em revisão',done:'Concluída'};
const reasonByStatus={
  open:'Pode avançar ou entrar em revisão; priorize a conclusão para liberar a cadeia.',
  blocked:'Há outro impedimento nesta tarefa. Combine apoio ou resolução antes de avançar.',
  release:'A tarefa anterior já foi concluída. Confira e registre a liberação do impedimento.',
  missing:'A tarefa anterior não consta da temporada. Confira e corrija o vínculo.',
};
const labels={open:'Próxima ação',blocked:'Impedimento na origem',release:'Pronta para liberação',missing:'Vínculo a revisar'};
function TaskInfo({task,students,today}) {
  const names=taskParticipants(task,students).map(p=>p.name).filter(Boolean);
  const late=task.dueDate&&task.status!=='done'&&task.dueDate<today;
  return <p className="ng-dependency-meta">
    <span><Users size={14} aria-hidden="true"/>{names.join(', ')||'Sem responsável'}</span>
    <span data-late={late||undefined}><CalendarDays size={14} aria-hidden="true"/>{task.dueDate?(late?'Vencida · ':task.dueDate===today?'Hoje · ':'')+showDay(task.dueDate):'Sem prazo'}</span>
    <span>{statuses[task.status]}</span>
  </p>;
}
export default function TaskDependencyPanel({tasks,students,seasonId,today,ready=true,onOpenTask,onOpenBlock}){
  const map=useMemo(()=>ready?buildTaskDependencyMap(tasks,{seasonId,today}):null,[tasks,seasonId,today,ready]);
  const [all,setAll]=useState(false);
  const items=map?(all?map.bottlenecks:map.bottlenecks.slice(0,5)):[];
  return <section className="ng-panel ng-dependencies" aria-label="Dependências e gargalos do Kanban">
    <header className="ng-section-header"><div><p className="ng-eyebrow"><GitBranch size={16}/> Fluxo da equipe</p><h3>Dependências e gargalos</h3><p>Veja quais entregas estão esperando outras tarefas e onde um apoio pode liberar mais trabalho.</p></div></header>
    {!map?<p className="ng-status-note" role="status">Aguardando confirmação das tarefas no servidor. Nenhum resultado estimado com dados incompletos.</p>:<>
      <div className="ng-dependency-metrics">
        <article><Link2 size={18}/><span>Esperando outra tarefa</span><strong>{map.waitingCount}</strong><small>Impedimentos registrados</small></article>
        <article><AlertTriangle size={18}/><span>Vencidas e dependentes</span><strong>{map.overdueCount}</strong><small>Atenção ao prazo</small></article>
        <article><GitBranch size={18}/><span>Pontos para destravar</span><strong>{map.bottlenecks.length}</strong><small>Origens das cadeias identificadas</small></article>
        <article><LockOpen size={18}/><span>Podem ser revisadas</span><strong>{map.ready.length}</strong><small>Dependência anterior concluída</small></article>
      </div>
      {!map.waitingCount&&<p className="ng-status-note">Nenhuma dependência aberta nas tarefas confirmadas. Para criar uma, abra o impedimento de uma tarefa, escolha “Depende de outra tarefa” e selecione a anterior.</p>}
      {map.bottlenecks.length>0&&<div className="ng-dependency-list"><h4>O que priorizar para liberar a equipe</h4>
        {items.map(group=><article className="ng-dependency-card" key={group.task.id}>
          <div className="ng-dependency-head"><div><span className="ng-dependency-badge">{labels[group.status]||'Revisar'}</span><h4>{group.task.text}</h4><TaskInfo task={group.task} students={students} today={today}/></div>
            <div className="ng-dependency-impact"><strong>{group.affected.length}</strong><span>{group.affected.length===1?'tarefa afetada':'tarefas afetadas'}</span><small>{group.directCount} direta(s) · {group.affected.length-group.directCount} indireta(s){group.overdueAffected? ' · '+group.overdueAffected+' vencida(s)':''}</small></div></div>
          <p>{reasonByStatus[group.status]}</p>
          {group.task.block?.reason&&<p className="ng-dependency-reason">Impedimento: {group.task.block.reason}</p>}
          <div className="ng-dependency-actions"><InterfaceButton variant="primary" onClick={()=>onOpenTask(group.task.id)}>Abrir tarefa <ArrowRight size={15}/></InterfaceButton>
            {group.task.block&&!group.task.block.resolvedAt&&onOpenBlock&&<InterfaceButton onClick={()=>onOpenBlock(group.task)}>Revisar impedimento</InterfaceButton>}</div>
          <details><summary>Ver {group.affected.length} tarefa(s) afetada(s)</summary><ul className="ng-dependency-affected">{group.affected.map(row=><li key={row.task.id}><button type="button" className="ng-text-link" onClick={()=>onOpenTask(row.task.id)}>{row.task.text}<ArrowRight size={14}/></button><TaskInfo task={row.task} students={students} today={today}/><small>{row.direct?'Depende diretamente':'Depende indiretamente'}{row.overdue?' · Prazo vencido':''}</small></li>)}</ul></details>
        </article>)}
        {map.bottlenecks.length>5&&<InterfaceButton onClick={()=>setAll(v=>!v)}>{all?'Mostrar cinco prioridades':`Ver todos os ${map.bottlenecks.length} pontos`}</InterfaceButton>}
      </div>}
      {map.ready.length>0&&<div className="ng-dependency-list"><h4>Dependência anterior concluída</h4><p>Revise o impedimento para liberar a tarefa. O sistema não libera nada automaticamente.</p>{map.ready.map(task=><article className="ng-dependency-card ng-dependency-compact" key={task.id}><div><strong>{task.text}</strong><p>Anterior: {map.completedPredecessor(task)?.text}</p><TaskInfo task={task} students={students} today={today}/></div><InterfaceButton onClick={()=>onOpenBlock?onOpenBlock(task):onOpenTask(task.id)}>Revisar liberação</InterfaceButton></article>)}</div>}
      {(map.incomplete.length>0||map.cycles.length>0)&&<div className="ng-dependency-list"><h4>Vínculos que precisam de revisão</h4><p className="ng-status-note">Não foi possível construir uma sequência segura para estes registros. Confira as dependências, sem liberar automaticamente.</p>{[...map.incomplete,...map.cycles].map(task=><article className="ng-dependency-card ng-dependency-compact" key={task.id}><div><strong>{task.text}</strong><p>{map.cycles.includes(task)?'Cadeia circular ou inconsistente.':'Tarefa anterior ausente nesta temporada.'}</p></div><InterfaceButton onClick={()=>onOpenBlock?onOpenBlock(task):onOpenTask(task.id)}>Revisar vínculo</InterfaceButton></article>)}</div>}
      {!!map.otherBlockedCount&&<p className="ng-status-note">{map.otherBlockedCount} outro(s) impedimento(s), como falta de material ou ajuda. Consulte o filtro “Bloqueadas”.</p>}
      <p className="ng-dependency-foot">O mapa é calculado a partir dos vínculos registrados, sem adivinhar datas, atribuir XP, avaliar alunos ou alterar tarefas. Uma mesma cadeia pode ter vários níveis; os números contam tarefas únicas por origem.</p>
    </>}
  </section>;
}
