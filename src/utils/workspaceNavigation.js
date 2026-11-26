export const navigationText = (value) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

// Saved shortcuts and open sessions may still point at a previous season's tools.
const generalDestinations = new Map([
  ['rubrics', 'competition'], ['rounds', 'training'], ['strategy', 'logbook'],
  ['sprint', 'kanban'], ['mission', 'kanban'], ['evaluations', 'kanban'],
]);
export const seasonTab = (id, managementActive) => managementActive ? generalDestinations.get(id) || id : id;

export function searchWorkspaceTabs(tabs, query) {
  const text = navigationText(query);
  if (!text) return tabs;
  const score = (tab) => { const name = navigationText(tab.label); return name === text ? 0 : name.startsWith(text) ? 1 : name.includes(text) ? 2 : 3; };
  return tabs.filter((tab) => navigationText(`${tab.label} ${tab.description}`).includes(text)).sort((a, b) => score(a) - score(b));
}
