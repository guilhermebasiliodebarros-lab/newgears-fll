export const resolveTaskTagFromStation = (station) => {
  if (!station) return 'geral';

  const normalizedStation = String(station)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (normalizedStation.includes('engenh')) return 'engenharia';
  if (normalizedStation.includes('inov')) return 'inovacao';
  if (normalizedStation.includes('gest')) return 'gestao';

  return 'geral';
};

export const TRAINING_TASKS = [
  { tag: 'engenharia', text: 'Testar a repetibilidade do percurso autônomo', estimatedMinutes: '45',
    completionCriteria: 'Repetir o mesmo percurso 10 vezes. Registrar acertos, falhas, versão do código e a próxima alteração.' },
  { tag: 'inovacao', text: 'Validar um problema com quem o enfrenta', estimatedMinutes: '30',
    completionCriteria: 'Registrar no Diário três necessidades observadas e uma hipótese que o protótipo deve testar.' },
  { tag: 'inovacao', text: 'Comparar duas versões do protótipo', estimatedMinutes: '45',
    completionCriteria: 'Aplicar o mesmo teste nas duas versões e justificar uma melhoria a partir dos resultados.' },
  { tag: 'gestao', text: 'Apresentar uma decisão de engenharia em dupla', estimatedMinutes: '20',
    completionCriteria: 'Explicar a decisão com uma evidência, responder a uma pergunta e registrar o próximo ajuste.' },
];

export const buildInitialKanbanTaskDraft = (station, dueDate = '') => ({
  text: '',
  dueDate,
  dueTime: '',
  tag: resolveTaskTagFromStation(station),
  priority: 'normal',
  gearReward: 0,
  estimatedMinutes: '',
  completionCriteria: '',
  participantId: '',
});
