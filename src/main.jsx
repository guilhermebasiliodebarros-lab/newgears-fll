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
const portalId = new URLSearchParams(window.location.search).get('portal');

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserStorageNotice />
    <ScreenRecovery>
      {portalId !== null ? <React.Suspense fallback={<p role="status">Carregando portal…</p>}><GuardianPortal id={portalId}/></React.Suspense> : publicPreview ? <React.Suspense fallback={<p role="status">Abrindo a prévia fictícia…</p>}><ManagementDemo publicPreview /></React.Suspense> : <App />}
    </ScreenRecovery>
  </React.StrictMode>,
)
