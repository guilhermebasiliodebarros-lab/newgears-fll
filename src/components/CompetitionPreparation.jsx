import { useId, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardList, ExternalLink, Flag, ListChecks, Plus, ShieldCheck, Users } from 'lucide-react';
import { DialogSurface, InterfaceButton } from './InterfacePrimitives';
import { addPreparationCriteria, PREPARATION_TRACKS, PREPARATION_LIMIT, preparationGaps, preparationIncludes } from '../utils/competitionPreparation';

function PreparationLibrary({ plan, onApply, onClose, editable }) {
  const [selected, setSelected] = useState([]);
  const [error, setError] = useState('');
  const room = Math.max(0, PREPARATION_LIMIT - plan.criteria.length);
  const available = PREPARATION_TRACKS.flatMap(({ items }) => items).filter((template) => !preparationIncludes(plan, template));
  const availableIds = new Set(available.map(({ id }) => id));
  const effective = selected.filter((id) => availableIds.has(id));
  const toggle = (id, checked) => {
    setSelected((current) => checked ? [...current.filter((value) => value !== id), id] : current.filter((value) => value !== id));
    setError('');
  };
  const apply = () => {
    if (!editable || !effective.length || effective.length > room) return;
    try {
      const { added, plan: next } = addPreparationCriteria(plan, effective);
      if (added) onApply(next, added);
      onClose();
    } catch (reason) { setError(reason.message); }
  };
  return <DialogSurface label="Modelos de preparação" onClose={onClose} closeButton className="ng-prep-library">
    <p className="ng-eyebrow">Trilhas internas de treino</p>
    <h2>Modelos de preparação</h2>
    <p>Selecione apenas os critérios que fazem sentido para a equipe. O modelo não altera a modalidade, os prazos ou os critérios existentes. Todos os itens adicionados começam sem evidência, sem nota e sem responsável.</p>
    <p className="ng-prep-library__counter" aria-live="polite"><strong>{effective.length} selecionado(s)</strong> · {room} espaço(s) de {PREPARATION_LIMIT} no plano</p>
    {PREPARATION_TRACKS.map((track) => <fieldset key={track.id} className="ng-prep-library__track">
      <legend>{track.title}</legend><p className="ng-eyebrow">{track.label}</p><p>{track.description}</p>
      {track.items.map((item) => {
        const already = preparationIncludes(plan, item);
        const checked = effective.includes(item.id);
        return <label key={item.id} className="ng-prep-library__option" data-added={already}>
          <input type="checkbox" checked={already || checked} disabled={!editable || already || (!checked && effective.length >= room)} onChange={(event) => toggle(item.id, event.target.checked)} />
          <span><strong>{item.title}</strong><small>{already ? 'Já consta no planejamento; será preservado.' : item.hint}</small></span>
          {already && <CheckCircle2 size={18} aria-hidden="true" />}
        </label>;
      })}
    </fieldset>)}
    {room === 0 && <p className="ng-status-note">O limite de critérios foi alcançado. Revise o plano antes de adicionar outra sugestão.</p>}
    {error && <p className="ng-error" role="alert">{error}</p>}
    <footer className="ng-prep-library__footer"><InterfaceButton onClick={onClose}>Cancelar</InterfaceButton><InterfaceButton variant="primary" disabled={!editable || !effective.length || effective.length > room} onClick={apply}><Plus size={16} />Adicionar {effective.length || ''} ao rascunho</InterfaceButton></footer>
  </DialogSurface>;
}

export default function CompetitionPreparation({ plan, generalSeason, canManage, editable, onConfigure, onSection, onApply, onNavigate }) {
  const [library, setLibrary] = useState(false);
  const heading = useId();
  const gaps = preparationGaps(plan);
  const pending = [
    { icon: Flag, text: 'Competição', detail: gaps.eventMissing ? 'Confirme modalidade, data e local quando divulgados.' : 'Modalidade, data e local preenchidos.', value: gaps.eventMissing ? 'A definir' : 'Definida', done: !gaps.eventMissing, onClick: editable ? onConfigure : null, action: 'Configurar' },
    { icon: ShieldCheck, text: 'Regulamento', detail: gaps.rulesMissing ? 'Inclua o documento oficial e a versão, quando houver.' : 'Documento e versão registrados.', value: gaps.rulesMissing ? 'A conferir' : 'Registrado', done: !gaps.rulesMissing, onClick: editable ? onConfigure : null, action: 'Configurar' },
    { icon: ClipboardList, text: 'Evidências', detail: gaps.criteriaTotal ? 'Acompanhe os critérios ainda não concluídos.' : 'Crie critérios internos antes de atribuir uma nota.', value: gaps.criteriaTotal ? `${gaps.pending} pendente(s)` : 'Sem critérios', done: gaps.criteriaTotal > 0 && gaps.pending === 0, onClick: () => onSection('criteria'), action: 'Ver critérios' },
    { icon: Users, text: 'Responsáveis', detail: `${gaps.criteriaWithoutOwner} critério(s) e ${gaps.pitWithoutOwner} item(ns) do pit sem responsável.`, value: gaps.criteriaWithoutOwner + gaps.pitWithoutOwner > 0 ? 'A distribuir' : 'Sem pendências', done: gaps.criteriaWithoutOwner + gaps.pitWithoutOwner === 0, onClick: () => onSection(gaps.criteriaWithoutOwner ? 'criteria' : 'pit'), action: 'Ver itens' },
  ];
  return <section className="ng-panel ng-competition__preparation-center" aria-labelledby={heading}>
    <div className="ng-section-header"><div><p className="ng-eyebrow"><ListChecks size={15} aria-hidden="true" /> Planejamento e acompanhamento</p><h3 id={heading}>{generalSeason ? 'Preparar a equipe, mesmo antes do torneio.' : 'Próximos passos da equipe.'}</h3></div>{generalSeason && <span className="ng-badge">Planejamento interno</span>}</div>
    <p className="ng-competition__prep-intro">{generalSeason ? 'Escolha metas que desenvolvam a equipe agora. Confirme a modalidade, regras, kits e inscrições com o SESI antes de tratar qualquer sugestão como requisito oficial.' : 'Revise os dados do evento e distribua as pendências. Os indicadores são internos e não estimam nota oficial.'}</p>
    <div className="ng-prep-gap-grid">{pending.map(({ icon: Icon, text, detail, value, done, onClick, action }) => <div className="ng-prep-gap" key={text} data-done={done}>
      <div><Icon size={18} aria-hidden="true" /><span>{text}</span>{done && <CheckCircle2 size={16} aria-label="Sem pendência" />}</div>
      <strong>{value}</strong><p>{detail}</p>
      {onClick && <button type="button" className="ng-text-link" onClick={onClick} aria-label={`${action}: ${text}`}>{action}<ArrowRight size={14} /></button>}
    </div>)}</div>
    {generalSeason && <div className="ng-competition__prep-model">
      <div><h4>Trilhas sugeridas para 2027</h4><p>Base comum de engenharia, programação, testes e comunicação; com opções de prática para FIRST K–8, FLL, FTC e OBR. Não são rubricas oficiais.</p><details><summary>Comunicado oficial da FIRST sobre 2027/28</summary><p>A FIRST prevê uma nova experiência K–8, com competição de robôs e projeto de inovação para a faixa de 8 a 14 anos. O anúncio de 18/11/2026 prevê SPIKE Prime ou a nova plataforma baseada em Arduino UNO Q para o mesmo jogo autônomo em campo de 4 × 8 pés. A participação e modalidade locais ainda precisam da confirmação do SESI.</p><a href="https://www.firstinspires.org/programs/k-8" className="ng-text-link" target="_blank" rel="noopener noreferrer">Ler a fonte oficial <ExternalLink size={14} /></a></details></div>
      <div className="ng-competition__prep-actions">{canManage && <InterfaceButton variant="primary" disabled={!editable} onClick={() => setLibrary(true)}><Plus size={16} />Modelos de preparação</InterfaceButton>}<InterfaceButton onClick={() => onNavigate('kanban')}>Abrir Kanban<ArrowRight size={16} /></InterfaceButton></div>
    </div>}
    {library && canManage && <PreparationLibrary plan={plan} editable={editable} onApply={onApply} onClose={() => setLibrary(false)} />}
  </section>;
}
