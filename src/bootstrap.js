// Keep the HTML recovery controls available even if a deployment/network failure
// prevents the React application (or one of its initial dependencies) from loading.
import { installDiagnostics, reportClientIssue } from './services/clientDiagnostics';
installDiagnostics();
const standalonePreview = /^\/previa-2027\/?$/.test(window.location.pathname);
const selectionGuide = /^\/previa-2027\/selecao\/?$/.test(window.location.pathname);
const startup = selectionGuide ? import('./selectionGuide2027.jsx') : standalonePreview ? import('./preview2027.jsx') : import('./main.jsx');
startup.catch((error) => {
  reportClientIssue(error, { area: 'startup', kind: 'module-load' });
  console.error('[New Gears] Não foi possível iniciar o aplicativo.', error);
  const title = document.querySelector('[data-startup-title]');
  const description = document.querySelector('[data-startup-description]');
  if (title) title.textContent = 'Não foi possível carregar o sistema.';
  if (description) description.textContent = 'Confira sua conexão e tente abrir novamente para carregar a versão disponível do site.';
  document.querySelector('.startup-message')?.setAttribute('role', 'alert');
});
