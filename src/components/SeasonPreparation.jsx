import { useState } from 'react';
import { ArrowRight, CalendarDays, Camera, CheckCircle2, Clock3, Flag, Gauge, ListChecks, Plus } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { buildSeasonPreparation, preparationTaskStatus } from '../utils/seasonPreparation';
import { RHYTHM_FRONTS, taskHasRhythmEvidence } from '../utils/seasonRhythm';
import { showDay } from '../utils/seasonManagement';
import './SeasonPreparation.css';

const numberOrDash = value => value == null ? '—' : value;
const dateLabel = date => showDay(date).slice(0, 5);
const roleCaption = (technical) => technical ? 'Metas da equipe' : 'Suas metas disponíveis';
const category = task => RHYTHM_FRONTS.find(front => front.id === task.tag)?.title || 'Outras tarefas';

function Forecast({ value, eventDate }) {
  if (!value) return null;
  const warning = value.afterEvent || value.status === 'beyond';
  return <article className="ng-preparation-forecast" data-warning={Boolean(warning)}>
    <Gauge size={22} aria-hidden="true" />
    <div>
      <h4>Previsão de conclusão das metas</h4>
      {value.status === 'estimated' ? <>
        <strong>{showDay(value.date)}</strong>
        <p>{value.recentCompleted} entregas concluídas com registro nas últimas quatro semanas completas ({Number(value.perWeek.toFixed(1)).toLocaleString('pt-BR')}/semana). Mantido esse ritmo, as {value.remaining} metas restantes terminariam em aproximadamente {value.days} dia(s).</p>
        {value.afterEvent && <p className="ng-preparation-alert"><Flag size={15}/> A estimativa ultrapassa a data da competição. Reveja prioridades, recursos e prazos com a equipe.</p>}
        {!eventDate && <p>Sem data confirmada do torneio, não é possível comparar a previsão com a competição.</p>}
      </> : value.status === 'empty' ? <p>Cadastre as metas no Kanban para iniciar o acompanhamento.</p>
        : value.status === 'complete' ? <p>Todas as metas registradas estão concluídas com evidência. Isso não significa que todos os critérios do torneio estejam cumpridos.</p>
        : value.status === 'beyond' ? <p>O ritmo registrado indicaria mais de um ano para as metas restantes. Reveja o planejamento; não extrapolamos uma data distante.</p>
        : <p>Ainda sem histórico suficiente para prever uma data. A estimativa precisa de pelo menos três entregas com evidência, em duas ou mais das últimas quatro semanas completas.</p>}
      <small>É uma estimativa simples de volume de tarefas, não uma promessa ou avaliação. Férias, complexidade, novos requisitos e mudanças de ritmo podem alterar a data.</small>
    </div>
  </article>;
}

function GoalRow({ task, today, technical, onOpenTask }) {
  const status = preparationTaskStatus(task, today);
  const title = task.text || 'Meta sem título';
  const participants = (task.participants || []).map(person => person?.name).filter(Boolean).join(', ');
  return <li className="ng-preparation-goal">
    <div className="ng-preparation-goal-main">
      <span className="ng-preparation-tag">{category(task)} · {task.dueDate ? dateLabel(task.dueDate) : 'Sem prazo'}</span>
      <button type="button" onClick={() => onOpenTask(task.id)} className="ng-preparation-goal-link">{title}<ArrowRight size={15} aria-hidden="true"/></button>
      {technical && <small>{participants || task.author || 'Responsável a combinar'}</small>}
    </div>
    <div className="ng-preparation-goal-state"><span className="ng-preparation-state" data-tone={status.tone}>{status.label}</span>
      <small>{taskHasRhythmEvidence(task) ? 'Registro informado' : 'Evidência a registrar'}</small>
    </div>
  </li>;
}

function WeekRow({ week, today, technical, onOpenTask }) {
  const status = week.count === 0 ? 'Sem metas definidas' : week.done === week.count ? 'Concluída' : week.overdue ? 'Prazos a rever' : 'Em preparação';
  return <article className="ng-preparation-week" data-current={week.current}>
    <header>
      <div><span>{week.current ? 'Semana atual' : week.past ? 'Semana anterior' : 'Semana planejada'}{week.eventWeek ? ' · Torneio' : ''}</span><h4>{dateLabel(week.start)} a {showDay(week.end)}</h4></div>
      <div className="ng-preparation-week-state"><strong>{week.count ? `${week.done}/${week.count}` : '—'}</strong><small>{status}</small></div>
    </header>
    {week.count > 0 ? <>
      <progress aria-label={'Metas concluídas na semana de '+showDay(week.start)} value={week.percent} max="100" />
      <div className="ng-preparation-week-totals"><span>{week.missingEvidence} sem registro</span>{week.overdue > 0 && <span data-tone="danger">{week.overdue} com prazo passado</span>}{week.review > 0 && <span>{week.review} aguardam revisão</span>}{week.blocked > 0 && <span data-tone="danger">{week.blocked} precisam de apoio</span>}</div>
      <ul>{week.tasks.map(task => <GoalRow key={task.id} {...{task, today, technical, onOpenTask}} />)}</ul>
    </> : <p className="ng-preparation-empty-week">{week.eventWeek ? 'Data do torneio cadastrada. Ainda não há metas com prazo nesta semana.' : 'Nenhuma meta com prazo definido nesta semana.'}</p>}
  </article>;
}

export default function SeasonPreparation({ tasks, tasksReady, plan, seasonId, today, technical, user, onOpenTask, onNavigate, onConfigure, onCriteria, compact = false, onExpand }) {
  const data = buildSeasonPreparation({ tasks, tasksReady, plan, seasonId, today, technical, user });
  const [showPrevious, setShowPrevious] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const summary = data.summary;
  const openTask = id => onOpenTask ? onOpenTask(id) : onNavigate('kanban');
  const future = data.weeks.filter(week => !week.past);
  const past = data.weeks.filter(week => week.past);
  const confirmed = !technical || tasksReady;
  return <section className={'ng-panel ng-season-preparation'+(compact?' ng-season-preparation--compact':'')} aria-label={compact?'Visão rápida do plano de preparação':'Plano de preparação para o torneio'}>
    <header className="ng-section-header">
      <div><p className="ng-eyebrow"><Flag size={16} /> Etapas da temporada</p><h3>Plano de preparação para o torneio</h3>
        <p>{technical ? 'Uma linha do tempo que acompanha as metas do Kanban, os registros e os prazos reais.' : 'Acompanhe suas metas e prazos disponíveis, sem comparações com colegas.'}</p></div>
      {compact ? <InterfaceButton variant="primary" onClick={onExpand}>Ver linha do tempo <ArrowRight size={15}/></InterfaceButton>
        : technical ? <InterfaceButton variant="primary" onClick={()=>onNavigate('kanban')}><Plus size={15}/> Definir metas no Kanban</InterfaceButton> : <InterfaceButton onClick={()=>onNavigate('kanban')}>Minhas tarefas <ArrowRight size={15}/></InterfaceButton>}
    </header>
    {!data.eventDate && <div className="ng-preparation-message"><CalendarDays size={20}/><div><strong>Data do torneio ainda a definir</strong><p>O calendário pode ser usado desde já sem presumir a modalidade ou o regulamento.</p></div>{technical && !compact && onConfigure && <InterfaceButton onClick={onConfigure}>Configurar competição</InterfaceButton>}</div>}
    {data.eventDate && <div className="ng-preparation-message"><CalendarDays size={20}/><div><strong>Torneio: {showDay(data.eventDate)}</strong><p>{data.eventDate < data.today ? 'A data cadastrada já passou. Revise a programação da temporada.' : 'Use a data cadastrada como referência para combinar o ritmo de preparação.'}</p></div></div>}
    {technical && !tasksReady && <p className="ng-status-note">Metas aguardando confirmação do servidor. Não calculamos progresso ou previsão sobre registros desatualizados.</p>}
    {!technical && !tasksReady && !summary?.count && <p className="ng-status-note">Ainda não há metas disponíveis na consulta. Abra o Kanban para verificar seu acesso.</p>}
    {(technical || summary?.count > 0 || tasksReady) && <div className="ng-preparation-metrics">
      <article><ListChecks size={17}/><span>{roleCaption(technical)}</span><strong>{numberOrDash(summary?.done)}{summary && <small> / {summary.count}</small>}</strong><p>Concluídas com registro</p></article>
      <article><Clock3 size={17}/><span>Prazos a rever</span><strong>{numberOrDash(summary?.overdue)}</strong><p>Metas ainda não concluídas com registro</p></article>
      <article><Camera size={17}/><span>Registro pendente</span><strong>{numberOrDash(summary?.missingEvidence)}</strong><p>{summary?.doneWithoutEvidence ? summary.doneWithoutEvidence+' já marcadas como concluídas, mas sem evidência' : 'Metas que ainda precisam de evidência'}</p></article>
      {technical && <article><CheckCircle2 size={17}/><span>Critérios do plano</span><strong>{data.criteria?.total ? data.criteria.pending : '—'}</strong><p>{data.criteria?.total ? 'Sem conclusão registrada de '+data.criteria.total+' critérios internos' : 'Nenhum critério cadastrado'}</p>{onCriteria && <button className="ng-text-link" type="button" onClick={onCriteria}>Abrir evidências <ArrowRight size={13}/></button>}</article>}
    </div>}
    {technical && <Forecast value={data.forecast} eventDate={data.eventDate}/>}
    {technical && confirmed && data.afterEvent > 0 && <p className="ng-preparation-alert" role="status"><Flag size={16}/>{data.afterEvent} meta(s) ainda abertas têm prazo depois do torneio cadastrado. Confira se são necessárias antes dele.</p>}
    {!compact && confirmed && <>
      <div className="ng-preparation-timeline-head"><div><h4>Linha do tempo semanal</h4><p>Cada meta aparece na semana do seu prazo. Metas sem data ficam separadas.</p></div>
        {past.length > 0 && <InterfaceButton aria-expanded={showPrevious} onClick={()=>setShowPrevious(value=>!value)}>{showPrevious?'Ocultar anteriores':`Ver anteriores (${past.length})`}</InterfaceButton>}</div>
      <div className="ng-preparation-weeks">
        {showPrevious && past.map(week=><WeekRow key={week.start} {...{week,today:data.today,technical,onOpenTask:openTask}}/>)}
        {(showAll?future:future.slice(0,6)).map(week=><WeekRow key={week.start} {...{week,today:data.today,technical,onOpenTask:openTask}}/>)}
      </div>
      {future.length>6 && <InterfaceButton aria-expanded={showAll} onClick={()=>setShowAll(value=>!value)}>{showAll?'Mostrar só seis semanas':`Ver todas as ${future.length} semanas futuras`}</InterfaceButton>}
      {data.withoutDate.length>0 && <article className="ng-preparation-week ng-preparation-undated"><header><div><span>Antes de encaixar no calendário</span><h4>Metas sem prazo</h4></div><span className="ng-preparation-state" data-tone="warning">{data.withoutDate.filter(task=>task.status!=='done'||!taskHasRhythmEvidence(task)).length} a combinar</span></header><ul>{data.withoutDate.map(task=><GoalRow key={task.id} {...{task,today:data.today,technical,onOpenTask:openTask}}/>)}</ul></article>}
      <p className="ng-preparation-caption"><ListChecks size={15}/>O fluxo de criação, evidência e aprovação é o mesmo do Kanban; nada precisa ser cadastrado duas vezes. Os indicadores não geram punições nem notas oficiais.</p>
    </>}
  </section>;
}
