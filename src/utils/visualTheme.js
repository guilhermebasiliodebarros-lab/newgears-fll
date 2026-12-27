export const THEME_STORAGE_KEY = 'newgears_visual_theme';
export const normalizeVisualTheme = value => value === 'light' ? 'light' : 'dark';
export const nextVisualTheme = value => normalizeVisualTheme(value) === 'light' ? 'dark' : 'light';
