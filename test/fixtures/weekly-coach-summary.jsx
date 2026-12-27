import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import WeeklyCoachSummary from '../../src/components/WeeklyCoachSummary.jsx';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';

const tasks=[{id:'t1',seasonId:'demo',status:'done',completedAt:'2027-03-02',tag:'engenharia',evidence:'Fictitious evidence',text:'PRIVATE DEMO NAME'},{id:'t2',seasonId:'demo',status:'todo',block:{reason:'PRIVATE BLOCK REASON',resolvedAt:null},dueDate:'2027-03-09'}];
const diary=[{id:'d1',studentId:'s1',seasonId:'demo',date:'2027-03-02',text:'PRIVATE DIARY'}];
const reports=[{id:'r1',seasonId:'demo',createdAt:'2027-03-04',status:'active',studentName:'PRIVATE REPORT NAME'}];
function Fixture(){
  const [role,setRole]=useState('admin');
  const [ready,setReady]=useState(true);
  const [destination,setDestination]=useState('');
  return <main className="newgears-workspace" style={{padding:16}}><label>Perfil<select aria-label="Perfil" value={role} onChange={event=>setRole(event.target.value)}><option value="admin">Técnico</option><option value="student">Aluno</option></select></label><label><input type="checkbox" checked={ready} onChange={e=>setReady(e.target.checked)}/> Fontes confirmadas</label><p role="status">{destination}</p><WeeklyCoachSummary user={{type:role}} seasonId="demo" today="2027-03-05" tasks={tasks} diary={diary} reports={reports} tasksReady={ready} diaryReady={ready} reportsReady={ready} onNavigate={setDestination}/></main>;
}
createRoot(document.querySelector('#root')).render(<Fixture/>);
