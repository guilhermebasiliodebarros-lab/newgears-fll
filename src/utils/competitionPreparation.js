// Internal coaching suggestions, not a competition rulebook or an official rubric.
import { competitionUrl, validateCompetitionPlan } from './competition.js';

export const PREPARATION_LIMIT = 16;

export const PREPARATION_TRACKS = [
  {
    id: 'base', title: 'Base comum', label: 'Comece antes da definição',
    description: 'Aprendizados que continuam úteis mesmo se a modalidade mudar.',
    items: [
      { id: 'prep-build', title: 'Construção modular e manutenção do robô', hint: 'Documentem montagem, revisões e facilidade de troca de peças.' },
      { id: 'prep-auto', title: 'Percurso autônomo com sensores', hint: 'Executem um percurso definido pela equipe e registrem o resultado.' },
      { id: 'prep-repeat', title: 'Repetibilidade dos testes', hint: 'Repitam o mesmo teste, anotem erros e comparem versões.' },
      { id: 'prep-portfolio', title: 'Diário de engenharia e versões', hint: 'Guardem decisão, motivo, teste, melhoria e quem participou.' },
      { id: 'prep-talk', title: 'Apresentação técnica e colaboração', hint: 'Ensaiem uma explicação curta com participação de todos.' },
      { id: 'prep-safety', title: 'Organização, segurança e conservação dos kits', hint: 'Mapeiem os materiais disponíveis e registrem o protocolo seguro de uso.' },
    ],
  },
  {
    id: 'first-k8', title: 'FIRST · próxima geração K–8', label: 'Se for o caminho adotado',
    description: 'Práticas inspiradas nas informações já anunciadas, sem presumir o regulamento local.',
    items: [
      { id: 'prep-k8-mission', title: 'Missões autônomas com estratégia de tempo', hint: 'Planejem sequência de missões em um tabuleiro próprio de treino.' },
      { id: 'prep-k8-innovation', title: 'Pesquisa de um problema e validação de solução', hint: 'Identifiquem usuários, testem um protótipo e documentem o retorno.' },
      { id: 'prep-k8-demo', title: 'Demonstração integrada de robô e projeto', hint: 'Mostrem as evidências de evolução, não apenas o resultado final.' },
    ],
  },
  {
    id: 'fll', title: 'FIRST LEGO League (FLL)', label: 'Referência interna de treino',
    description: 'Temas de preparação inspirados na experiência anterior da FLL. Não são a rubrica oficial de 2027.',
    items: [
      { id: 'prep-fll-design', title: 'Evolução do robô: decisões, testes e melhorias', hint: 'Vinculem versões do robô, garra e resultados de testes reais.' },
      { id: 'prep-fll-research', title: 'Projeto de inovação: pesquisa, protótipo e validação', hint: 'Organizem documentos, diários, registros de protótipo e retornos reais.' },
      { id: 'prep-fll-team', title: 'Colaboração, descoberta e apresentação da equipe', hint: 'Registrem atividades concretas, aprendizado e ensaios sem atribuir nota oficial.' },
    ],
  },
  {
    id: 'ftc', title: 'FIRST Tech Challenge', label: 'Se a modalidade for confirmada',
    description: 'Sugestões de engenharia e treinamento, não exigências da próxima temporada.',
    items: [
      { id: 'prep-ftc-motion', title: 'Controle de movimento e mecanismos', hint: 'Validem movimentos, ajustes e funcionamento em módulos com os kits disponíveis.' },
      { id: 'prep-ftc-software', title: 'Lógica de controle e arquitetura do código', hint: 'Organizem o código em módulos, revisem as mudanças e testem interfaces.' },
      { id: 'prep-ftc-roles', title: 'Operação, estratégia e portfólio técnico', hint: 'Ensaiem a divisão de funções, o registro das decisões e a comunicação da equipe.' },
    ],
  },
  {
    id: 'obr', title: 'OBR e desafios de percurso', label: 'Se a modalidade for confirmada',
    description: 'Exercícios para robôs autônomos, adaptáveis ao regulamento que vier.',
    items: [
      { id: 'prep-obr-line', title: 'Detecção de trajetos e calibração', hint: 'Avaliem condições de piso e iluminação diferentes no percurso de treino.' },
      { id: 'prep-obr-recovery', title: 'Recuperação de desvios e obstáculos', hint: 'Planejem testes de recuperação e comparem tempos e falhas.' },
      { id: 'prep-obr-log', title: 'Registro de voltas completas e incidentes', hint: 'Usem a mesma métrica entre tentativas para enxergar a evolução.' },
    ],
  },
];

const titleKey = (value) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
const allTemplates = PREPARATION_TRACKS.flatMap(({ items }) => items);
const contains = (criteria, template) => criteria.some((item) => item.id === template.id || titleKey(item.title) === titleKey(template.title));

export const preparationIncludes = (plan, template) => contains(plan.criteria, template);

export function addPreparationCriteria(plan, selectedIds) {
  const clean = validateCompetitionPlan(plan);
  const requested = new Set(Array.isArray(selectedIds) ? selectedIds : []);
  const additions = allTemplates.filter((item) => requested.has(item.id) && !contains(clean.criteria, item));
  if (clean.criteria.length + additions.length > PREPARATION_LIMIT) throw Error('O plano aceita até 16 critérios. Selecione menos itens.');
  // Even suggested evidence must be recorded afterwards from observed results.
  const rows = additions.map(({ id, title }) => ({ id, title, weight: 1, status: 'todo', owner: '', evidence: '', evidenceUrl: '' }));
  return { added: rows.length, plan: validateCompetitionPlan({ ...clean, criteria: [...clean.criteria, ...rows] }) };
}

export function preparationGaps(plan) {
  const pending = plan.criteria.filter((item) => item.status !== 'done' || (item.evidence.trim().length < 8 && !competitionUrl(item.evidenceUrl)));
  const criteriaWithoutOwner = pending.filter((item) => !item.owner.trim()).length;
  const pitWithoutOwner = plan.pit.filter((item) => !item.checked && !item.owner.trim()).length;
  return {
    eventMissing: !plan.event.program.trim() || !plan.event.date || !plan.event.location.trim(),
    rulesMissing: !plan.event.rulebookUrl || !plan.event.rulebookVersion.trim(),
    criteriaTotal: plan.criteria.length,
    pending: pending.length,
    criteriaWithoutOwner,
    pitWithoutOwner,
    unscheduled: plan.schedule.length === 0,
  };
}
