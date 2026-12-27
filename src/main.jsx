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
// The public preview uses a fixed, clearly labelled example. No real student
// identifiers, family credentials, or Firestore reads are needed to open it.
const sampleFamilySummary = Object.freeze({
  displayName: 'Alex', periodStart: '2027-02-15', periodEnd: '2027-02-21',
  updatedAt: '2027-02-22T08:20:00-03:00',
  tasksDone: 4, tasksTotal: 5, attendancePresent: 3, attendanceTotal: 3,
  weeks: [
    '2027-02-15|4|5|v-v-m--|y',
    '2027-02-08|5|5|v-v-v--|n',
    '2027-02-01|2|4|v-r-a--|n',
  ],
  learning: 'Programou o robô para ajustar a trajetória e registrou os testes de precisão da garra.',
  development: 'Colaborou com os colegas, explicou as decisões e passou a registrar evidências durante o treino.',
  assessment: 'Bom progresso na programação e na apresentação oral. Precisa concluir a documentação da versão da garra.',
  nextStep: 'Repetir três testes da missão, registrar os resultados e apresentar o que mudou no próximo treino.'
});
const familyDemo = publicPreview && new URLSearchParams(window.location.search).get('familia') === 'demo';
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
  if (familyDemo) return <React.Suspense fallback={<p role="status">Abrindo exemplo fictício…</p>}><GuardianCapability key="family-demo" secret={'0'.repeat(64)} demoSummary={sampleFamilySummary}/></React.Suspense>;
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
