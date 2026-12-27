import { useEffect, useSyncExternalStore } from 'react';
import { browserStorage } from '../utils/browserStorage';
import { THEME_STORAGE_KEY, normalizeVisualTheme, nextVisualTheme } from '../utils/visualTheme';

const listeners = new Set();
let theme = normalizeVisualTheme(browserStorage.getItem(THEME_STORAGE_KEY));
const getTheme = () => theme;
const notify = () => listeners.forEach(listener => listener());
const onStorage = event => {
  if (event.key === THEME_STORAGE_KEY || event.key === null) {
    theme = normalizeVisualTheme(browserStorage.getItem(THEME_STORAGE_KEY));
    document.documentElement.dataset.newgearsTheme = theme;
    notify();
  }
};
const subscribe = listener => {
  listeners.add(listener);
  if (listeners.size === 1) window.addEventListener('storage', onStorage);
  return () => { listeners.delete(listener); if (!listeners.size) window.removeEventListener('storage', onStorage); };
};
export function toggleVisualTheme() {
  theme = nextVisualTheme(theme);
  browserStorage.setItem(THEME_STORAGE_KEY, theme);
  document.documentElement.dataset.newgearsTheme = theme;
  notify();
}
export function useVisualTheme() {
  const visualTheme = useSyncExternalStore(subscribe, getTheme, () => 'dark');
  useEffect(() => { document.documentElement.dataset.newgearsTheme = visualTheme; }, [visualTheme]);
  return [visualTheme, toggleVisualTheme];
}
