import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import TeamSkills from '../../src/components/TeamSkills.jsx';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';

const records=new Map();
const students=[{id:'ana',name:'Ana demo',station:'Engenharia',status:'active'},{id:'bia',name:'Bia demo',station:'Inovação',status:'active'}];
const fixtureStore={
  subscribe:({studentId,onData})=>{onData(records.get(studentId)||null);return ()=>{};},
  save:async({studentId,record,expectedRevision})=>{records.set(studentId,{...record,revision:expectedRevision+1});return expectedRevision+1;}
};
function Fixture(){
  const [role,setRole]=useState('admin');
  return <main className="newgears-workspace" style={{padding:16}}><label>Perfil de teste<select aria-label="Perfil de teste" value={role} onChange={e=>setRole(e.target.value)}><option value="admin">Técnico</option><option value="student">Ana</option><option value="student2">Bia</option></select></label><TeamSkills key={role} db={{}} user={role==='admin'?{type:'admin'}:{type:'student',studentId:role==='student'?'ana':'bia'}} students={students} student={students[role==='student2'?1:0]} seasonId="demo" store={fixtureStore}/></main>;
}
createRoot(document.querySelector('#root')).render(<Fixture/>);
