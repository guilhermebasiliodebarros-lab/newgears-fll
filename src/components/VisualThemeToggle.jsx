import { Moon, Sun } from 'lucide-react';
export default function VisualThemeToggle({ theme='dark', onToggleTheme, className='', compact=false }) {
  const light = theme === 'light';
  const Icon = light ? Moon : Sun;
  const label = light ? 'Ativar modo escuro' : 'Ativar modo claro';
  return <button type="button" onClick={onToggleTheme} className={'ng-theme-toggle '+className} title={label} aria-label={label}>
    <Icon size={18} aria-hidden="true" />{!compact && <span>{light ? 'Modo escuro' : 'Modo claro'}</span>}
  </button>;
}
