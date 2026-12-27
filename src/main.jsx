import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ScreenRecovery, { BrowserStorageNotice } from './components/ScreenRecovery.jsx'
import './index.css' // <--- ESSA LINHA É QUE FAZ O DESIGN FUNCIONAR!
import './components/WorkspaceDesign.css'

// Public preview contains only simulated session data. Production mail-test
// actions stay available only from the authenticated technician workspace.
const publicPreview = /^\/previa-2027\/?$/.test(window.location.pathname);
const ManagementDemo = React.lazy(() => import('./views/season-management/ManagementDemo.jsx'));
const GuardianPortal = React.lazy(() => import('./components/GuardianPortal.jsx'));
const GuardianCapability = React.lazy(() => import('./components/GuardianCapability.jsx'));
const currentFamilySecret = () => new URLSearchParams(window.location.hash.slice(1)).get('consulta');
function WorkspaceEntry() {
  const [familySecret, setFamilySecret] = React.useState(currentFamilySecret);
  React.useEffect(() => {
    const refreshSecret = () => setFamilySecret(currentFamilySecret());
    window.addEventListener('hashchange', refreshSecret);
    refreshSecret();
    return () => window.removeEventListener('hashchange', refreshSecret);
  }, []);
  // A change of capability in the same browser tab must discard the previous
  // student's data and supplied code, even if only the URL fragment changes.
  if (familySecret !== null) return <React.Suspense fallback={<p role="status">Carregando consulta…</p>}><GuardianCapability key={familySecret} secret={familySecret}/></React.Suspense>;
  if (portalId !== null) return <React.Suspense fallback={<p role="status">Carregando portal…</p>}><GuardianPortal id={portalId}/></React.Suspense>;
  if (publicPreview) return <React.Suspense fallback={<p role="status">Abrindo a prévia fictícia…</p>}><ManagementDemo publicPreview /></React.Suspense>;
  return <App />;
}
const portalId = new URLSearchParams(window.location.search).get('portal');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserStorageNotice />
    <ScreenRecovery>
      <WorkspaceEntry />
    </ScreenRecovery>
  </React.StrictMode>,
)
