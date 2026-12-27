import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import GuardianPortalCoach from '../../src/components/GuardianPortalCoach.jsx';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';
const records=new Map(),user={type:'admin'},studentUser={type:'student'},students=[{id:'a',name:'Ana fictícia',status:'active'},{id:'b',name:'Bia fictícia',status:'active'}];
const store={
 load:async({studentId})=>records.get(studentId)||null,
 publish:async({studentId,record,expectedRevision})=>{const before=records.get(studentId);records.set(studentId,{id:'12345678-1234-4123-8123-123456789abc',active:before?.active??true,grants:before?.grants||[],summary:{...record,revision:expectedRevision+1,updatedAt:'2027-02-10T12:00:00Z'}});},
 grant:async({studentId,email,role,active})=>{const r=records.get(studentId);records.set(studentId,{...r,grants:[...r.grants.filter(item=>item.email!==email),{email,role,active}]});},
 setActive:async({studentId,active})=>{const r=records.get(studentId);records.set(studentId,{...r,active});}
};
function Fixture(){
 const [role,setRole]=useState('admin');
 return <main className="newgears-workspace" style={{padding:16}}><label>Perfil<select aria-label="Perfil" value={role} onChange={e=>setRole(e.target.value)}><option value="admin">Técnico</option><option value="student">Aluno</option></select></label><GuardianPortalCoach demo store={store} students={students} user={role==='admin'?user:studentUser} seasonId="demo" today="2027-02-10"/></main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
