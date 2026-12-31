import { useEffect, useState } from 'react';
import { menuStorageKey, normalizeMenu, readWorkspaceMenu, saveWorkspaceMenu } from '../utils/workspaceMenu';
import { favoritesStorageKey } from '../utils/workspaceFavorites';

const load = (key) => {
  try { return readWorkspaceMenu(window.localStorage, key); }
  catch { return normalizeMenu({}); }
};
export function useWorkspaceMenu(accountKey) {
  const [entry, setEntry] = useState(() => ({ key: accountKey, prefs: load(accountKey), error: '' }));
  const current = entry.key === accountKey ? entry : { key: accountKey, prefs: load(accountKey), error: '' };
  useEffect(() => {
    const sync = (event) => {
      if (event.key === null || event.key === menuStorageKey(accountKey) || event.key === favoritesStorageKey(accountKey)) {
        setEntry({ key: accountKey, prefs: load(accountKey), error: '' });
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [accountKey]);
  const setPrefs = (next) => {
    const prefs = normalizeMenu(next);
    let error = '';
    try { saveWorkspaceMenu(window.localStorage, accountKey, prefs); }
    catch { error = 'O navegador não salvou as preferências; elas valem apenas nesta sessão.'; }
    setEntry({ key: accountKey, prefs, error });
  };
  const toggleFavorite = (id) => {
    const favorites = current.prefs.favorites;
    setPrefs({ ...current.prefs, favorites: favorites.includes(id) ? favorites.filter(value => value !== id) : [...favorites, id] });
  };
  return { prefs: current.prefs, error: current.error, setPrefs, toggleFavorite };
}
