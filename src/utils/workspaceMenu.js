import { normalizeFavorites, readWorkspaceFavorites } from './workspaceFavorites.js';

export const menuStorageKey = (accountKey) => `newgears_workspace_menu_v2:${encodeURIComponent(accountKey)}`;
export const menuGroupId = (label) => String(label).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '_').replace(/^_|_$/g, '');
const normalizeOrder = (value) => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && /^[a-z_]{1,64}$/.test(id)))].slice(0, 80) : [];
export const normalizeMenu = (value) => ({
  favorites: normalizeFavorites(value?.favorites),
  groups: normalizeOrder(value?.groups),
  tabs: normalizeOrder(value?.tabs),
});
export function readWorkspaceMenu(storage, accountKey) {
  try {
    const raw = storage.getItem(menuStorageKey(accountKey));
    if (raw !== null) return normalizeMenu(JSON.parse(raw));
  } catch { /* A corrupt or unavailable preference must not block navigation. */ }
  return normalizeMenu({ favorites: readWorkspaceFavorites(storage, accountKey) });
}
export function saveWorkspaceMenu(storage, accountKey, prefs) {
  storage.setItem(menuStorageKey(accountKey), JSON.stringify(normalizeMenu(prefs)));
}
export function orderMenu(items, preferred, getId = item => item.id) {
  const rank = new Map(preferred.map((id, index) => [id, index]));
  return [...items].sort((a, b) => (rank.get(getId(a)) ?? Infinity) - (rank.get(getId(b)) ?? Infinity));
}
// The visible subset alone changes order; hidden entries stay saved for their original role/mode.
export function moveMenuItem(current, visible, id, delta) {
  const index = visible.indexOf(id), target = index + delta;
  if (index < 0 || ![-1, 1].includes(delta) || target < 0 || target >= visible.length) return current;
  const next = [...visible];
  [next[index], next[target]] = [next[target], next[index]];
  const visibleSet = new Set(visible);
  return [...current.filter(value => !visibleSet.has(value)), ...next];
}
export function moveFavorite(current, visible, id, delta) {
  const index = visible.indexOf(id), target = index + delta;
  if (index < 0 || ![-1, 1].includes(delta) || target < 0 || target >= visible.length) return current;
  const next = [...visible];
  [next[index], next[target]] = [next[target], next[index]];
  let i = 0;
  const visibleSet = new Set(visible);
  return current.map(value => visibleSet.has(value) ? next[i++] : value);
}
