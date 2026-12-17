import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CalendarClock, ClipboardCheck, Columns3, ExternalLink, Flag, MonitorPlay, ShieldCheck, Zap } from 'lucide-react';
import { OCCURRENCE_DAYS, OCCURRENCE_LIMIT, PREVIOUS_TRAINING_REVIEW, TRAINING_BLOCKS, TRAINING_PRESENTATION } from '../../utils/seasonManagement.js';
import { TRAINING_EVIDENCE_WINDOWS } from '../../utils/trainingAssessment.js';
import { RUBRIC_LEVELS } from '../../utils/trainingReview.js';
import { TASK_XP, XP_LEVELS } from '../../utils/seasonXp.js';

const range = ({ start, end }) => start + '–' + end;
const formattedXp = new Intl.NumberFormat('pt-BR');
const simulationPath = '/previa-2027/?testar=avaliacao&perfil=aluno';

function Routine() {
  return <>
    <p className="sg-intro">A manhã começa com uma entrega combinada para cada integrante. Nos blocos de trabalho, siga a tarefa e avise assim que algo impedir o avanço.</p>
    <ol className="sg-timeline">
      {TRAINING_BLOCKS.map((block) => (
        <li key={block.start} data-pause={block.pause || undefined}>
          <span className="sg-time">{range(block)}</span>
          <div><h3>{block.title}</h3>
            <p>{block === PREVIOUS_TRAINING_REVIEW ? 'O técnico avalia o trabalho anterior ou repõe uma avaliação pendente.' : block.detail}</p>
          </div>
        </li>
      ))}
      <li data-pause="true">
        <span className="sg-time">11:20–12:40</span>
        <div><h3>Almoço, tarefas da escola e tempo livre</h3><p>Depois do fechamento, há tempo para almoçar, estudar ou relaxar. As aulas começam às 12h40.</p></div>
      </li>
    </ol>
    <p className="sg-note">Água e banheiro continuam disponíveis durante o treino. Peça ao técnico antes de sair.</p>
  </>;
}

function Work() {
  return <>
    <p className="sg-intro">Todo integrante usa o sistema durante o treino. Comece em <strong>Hoje</strong> para ver sua prioridade e abra o cartão no <strong>Kanban</strong>.</p>
    <div className="sg-grid sg-grid--work">
      <article className="sg-card sg-example" aria-labelledby="sg-task-example">
        <span className="sg-label">Exemplo de cartão</span>
        <h3 id="sg-task-example">Conferir a calibração do sensor</h3>
        <dl>
          <div><dt>Responsável</dt><dd>Alex, aluno fictício</dd></div>
          <div><dt>Prazo</dt><dd>09h15</dd></div>
          <div><dt>Critério de conclusão</dt><dd>Registrar cinco leituras e conferir a variação.</dd></div>
        </dl>
      </article>
      <ol className="sg-steps">
        <li><h3>Ao começar, mova o cartão para Em andamento</h3><p>Leia o prazo e o critério. Combine dúvidas antes de executar.</p></li>
        <li><h3>Se travar, peça ajuda na hora</h3><p>Em Hoje, use <strong>Pedir ajuda</strong>. Diga o que impede o avanço e o que já tentou. Combine outra entrega se precisar esperar.</p></li>
        <li><h3>Ao terminar, envie para revisão</h3><p>Registre o resultado no cartão. O técnico aprova a entrega ou indica o que precisa de ajuste.</p></li>
      </ol>
    </div>
    <div className="sg-grid">
      <article className="sg-card"><h3><BookOpen aria-hidden="true" size={20} /> Diário</h3><p>Anote testes, decisões e descobertas para a equipe conseguir retomar o trabalho.</p></article>
      <article className="sg-card"><h3><CalendarClock aria-hidden="true" size={20} /> Agenda</h3><p>Confira os próximos prazos, ensaios e compromissos da equipe.</p></article>
    </div>
  </>;
}

function Assessment() {
  return <>
    <p className="sg-intro">Em <strong>Hoje → Avaliação do treino</strong>, guarde uma foto ou captura e uma frase de andamento em cada bloco. O sistema marca a hora em que recebe o registro.</p>
    <div className="sg-grid">
      {TRAINING_EVIDENCE_WINDOWS.map((block) => <article className="sg-card" key={block.id}>
        <span className="sg-time">{range(block)}</span>
        <h3>{block.title}</h3><p>{block.id === 'first' ? 'Mostre de onde partiu. Pode ser um esboço, a montagem inicial ou a pergunta que está investigando.' : 'Mostre o que fez depois. Pode ser uma alteração, um teste, uma fonte consultada ou o andamento de um contato.'}</p>
      </article>)}
    </div>
    <article className="sg-card sg-example">
      <h3>{range(TRAINING_PRESENTATION)} · Apresente seu trabalho</h3>
      <p>Entregue o roteiro e explique ao técnico, com suas palavras, o que fez, o que observou e o próximo passo.</p>
      <div className="sg-grid">
        <p><strong>Montagem, programação ou teste.</strong> Mostre a mudança e explique o que aconteceu, mesmo se o teste falhou.</p>
        <p><strong>Pesquisa, leitura ou contato.</strong> Mostre a fonte, o que aprendeu e se ainda aguarda uma resposta.</p>
      </div>
    </article>
    <p className="sg-note"><strong>{range(PREVIOUS_TRAINING_REVIEW)} · Avaliação do dia anterior.</strong> O técnico usa a rubrica para avaliar o seu trabalho. Se precisar adiar, a avaliação fica pendente para reposição.</p>
  </>;
}

function Progress() {
  return <>
    <p className="sg-intro">Em <strong>Meu XP</strong>, você vê seu próprio nível, total e extrato. O ranking geral fica disponível somente para o técnico responsável.</p>
    <div className="sg-grid">
      <article className="sg-card sg-example"><h3>+{TASK_XP} XP por tarefa aprovada</h3>
        <p>A primeira aprovação no Kanban dá XP a cada participante ativo registrado no cartão.</p>
      </article>
      <article className="sg-card"><h3>XP por critério da avaliação</h3><p>A pontuação de cada item e a devolutiva aparecem no seu extrato.</p></article>
    </div>
    <dl className="sg-scale" aria-label="Pontuação da rubrica">
      {Object.values(RUBRIC_LEVELS).map(({ label, xp }) => <div key={xp}><dt>{xp} XP</dt><dd>{label}</dd></div>)}
    </dl>
    <h3 className="sg-subtitle">Níveis da equipe</h3>
    <ul className="sg-levels" aria-label="Níveis da equipe">
      {XP_LEVELS.map(({ name, min, max }) => <li key={name}><strong>{name}</strong>
        <span>{Number.isFinite(max) ? formattedXp.format(min) + ' a ' + formattedXp.format(max) + ' XP' : 'A partir de ' + formattedXp.format(min) + ' XP'}</span>
      </li>)}
    </ul>
  </>;
}

function Conduct() {
  return <>
    <p className="sg-intro">O treino pode ser leve. Nos blocos de trabalho, use o tempo e os equipamentos para a entrega combinada e respeite a concentração de quem está trabalhando.</p>
    <ul className="sg-steps">
      <li><h3>Respeite o horário de cada atividade</h3><p>Jogos e brincadeiras que interrompem o trabalho ficam para a pausa ou para depois do fechamento.</p></li>
      <li><h3>Combine antes de mexer no trabalho de outra frente</h3><p>Peça autorização para alterar peças, montagens, arquivos ou código de outro grupo.</p></li>
      <li><h3>Mostre sua contribuição</h3><p>Registre o que você fez na tarefa e esteja pronto para explicar de onde veio a informação e o que o teste mostrou.</p></li>
    </ul>
    <p className="sg-note">Ocorrências confirmadas entram na contagem dos últimos {OCCURRENCE_DAYS} dias corridos. Na {OCCURRENCE_LIMIT}ª confirmação, a permanência na equipe passa por revisão com escuta do aluno e alinhamento com a coordenação.</p>
  </>;
}

function Practice() {
  return <>
    <p className="sg-intro">Na simulação, você entra como Alex de Teste. Encontre a tarefa em <strong>Hoje</strong>, abra o cartão e procure o prazo e o critério de conclusão.</p>
    <div className="sg-grid">
      <details className="sg-card sg-prompt">
        <summary>O sensor está emprestado. O que você faz?</summary>
        <p>Peça ajuda ao técnico e diga que o sensor está com outra frente. Combine o próximo passo. Enquanto espera, você pode preparar a tabela para anotar as cinco leituras.</p>
      </details>
      <details className="sg-card sg-prompt">
        <summary>Chegaram as 11h. O que você mostra?</summary>
        <p>Abra os registros feitos durante o treino e diga o que conseguiu observar. Explique também o que ainda falta testar.</p>
      </details>
    </div>
    <div className="sg-actions"><a className="sg-button sg-button--primary" href={simulationPath} target="_blank" rel="noopener">
      Abrir a simulação <ExternalLink size={17} aria-hidden="true" />
    </a><small>Dados fictícios. Abre em outra aba.</small></div>
  </>;
}

const sections = [
  { id: 'rotina', label: 'Rotina', title: 'Como funciona a manhã', icon: CalendarClock, content: Routine },
  { id: 'tarefas', label: 'Tarefas', title: 'Do cartão à entrega', icon: Columns3, content: Work },
  { id: 'avaliacao', label: 'Avaliação', title: 'Como registrar e apresentar o treino', icon: ClipboardCheck, content: Assessment },
  { id: 'xp', label: 'XP e ranking', title: 'Como acompanhar seu XP', icon: Zap, content: Progress },
  { id: 'convivencia', label: 'Convivência', title: 'Os combinados da equipe', icon: ShieldCheck, content: Conduct },
  { id: 'demonstracao', label: 'Demonstração', title: 'Experimente um treino', icon: Flag, content: Practice },
];

export default function SelectionGuide() {
  const [presenting, setPresenting] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const stepTitle = useRef(null);
  const modeButton = useRef(null);
  const visible = presenting ? [sections[slideIndex]] : sections;
  const isLast = slideIndex === sections.length - 1;

  useEffect(() => {
    if (presenting) stepTitle.current?.focus();
  }, [presenting, slideIndex]);

  function toggleMode() {
    if (presenting) modeButton.current?.focus();
    else setSlideIndex(0);
    setPresenting(!presenting);
  }

  function handleKeys(event) {
    if (!presenting || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      toggleMode();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const offset = event.key === 'ArrowLeft' ? -1 : 1;
      setSlideIndex((index) => Math.min(sections.length - 1, Math.max(0, index + offset)));
    }
  }

  return <main className={'sg' + (presenting ? ' sg--presenting' : '')} onKeyDown={handleKeys}>
    <header className="sg-header">
      <div className="sg-brand"><img src="/newgears.svg" alt="" width="44" height="44" /><div><strong>New Gears</strong><span>Seleção 2027</span></div></div>
      {presenting && <nav className="sg-pager" aria-label="Controle da apresentação">
        <button type="button" className="sg-button" onClick={() => setSlideIndex(slideIndex - 1)} disabled={slideIndex === 0}>
          <ArrowLeft size={17} aria-hidden="true" />Anterior
        </button>
        <p>Etapa {slideIndex + 1} de {sections.length}</p>
        <button type="button" className="sg-button sg-button--primary" onClick={() => isLast ? toggleMode() : setSlideIndex(slideIndex + 1)}>
          {isLast ? 'Encerrar apresentação' : 'Próxima etapa'}<ArrowRight size={17} aria-hidden="true" />
        </button>
      </nav>}
      <button ref={modeButton} type="button" className="sg-button sg-mode" aria-pressed={presenting} onClick={toggleMode}>
        <MonitorPlay size={18} aria-hidden="true" />{presenting ? 'Ver guia completo' : 'Modo apresentação'}
      </button>
    </header>
    {!presenting && <>
      <section className="sg-hero" aria-labelledby="sg-title">
        <h1 id="sg-title">Seu treino na New Gears</h1>
        <p>Conheça os horários, o trabalho em equipe e como você vai usar o sistema se entrar na equipe.</p>
      </section>
      <nav className="sg-index" aria-label="Tópicos do guia">
        {sections.map(({ id, label, icon: Icon }) => <a key={id} href={'#' + id}><Icon size={18} aria-hidden="true" />{label}</a>)}
      </nav>
    </>}
    <div className="sg-content">
      {visible.map(({ id, title, icon: Icon, content: Content }) => <section className="sg-section" id={id} key={id} aria-labelledby={'sg-heading-' + id}>
        <h2 id={'sg-heading-' + id} ref={presenting ? stepTitle : undefined} tabIndex={presenting ? -1 : undefined}><Icon aria-hidden="true" />{title}</h2>
        <Content />
      </section>)}
    </div>
  </main>;
}
