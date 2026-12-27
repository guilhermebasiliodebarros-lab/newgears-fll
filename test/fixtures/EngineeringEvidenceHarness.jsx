import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import EngineeringEvidenceArchive from '../../src/components/EngineeringEvidenceArchive';
import EngineeringVersionFields from '../../src/components/EngineeringVersionFields';
import { evidenceFormValidation, evidenceFormFields } from '../../src/utils/engineeringEvidence';
import { readInlineMedia } from '../../src/utils/inlineMedia';
import '../../src/index.css';
function Harness() {
 const [admin,setAdmin]=useState(true),[record,setRecord]=useState(null),[file,setFile]=useState(null),[message,setMessage]=useState('');
 const [items,setItems]=useState([{id:'a',seasonId:'2027',name:'Colibri',version:'V1',changes:'Encaixe novo',date:'2027-03-01'},{id:'old',seasonId:'2026',name:'Antigo',version:'V1',changes:'Exemplo',date:'2026-03-01'}]);
 const open=(row={})=>{setRecord(row);setMessage('');setFile(null)};
 return <main className="max-w-4xl mx-auto p-3"><label>Perfil <select value={admin?'admin':'student'} onChange={e=>{setAdmin(e.target.value==='admin');setRecord(null)}}><option value="admin">Técnico</option><option value="student">Aluno</option></select></label>
 <EngineeringEvidenceArchive attachments={admin?items:[]} seasonId="2027" isAdmin={admin} onOpenAttachment={open} onOpenAttachmentEdit={open} onOpenDiary={()=>setMessage('diário')} onOpenTraining={()=>setMessage('treino')}/>
 {record && admin && <form className="mt-6" onSubmit={async e=>{e.preventDefault();const fd=new FormData(e.currentTarget);const photo=file?await readInlineMedia(file,{encodeJpeg:true}):record.image;const error=evidenceFormValidation(fd,photo);if(error){setMessage(error);return}setItems(old=>[...old.filter(x=>x.id!==record.id),{...record,id:record.id||'new',seasonId:'2027',date:fd.get('date'),...evidenceFormFields(fd),image:photo}]);setRecord(null);setMessage('salvo')}}><EngineeringVersionFields kind="attachment" record={record} today="2027-03-01" rounds={[]} managementActive selectedFile={file} onFileSelect={e=>setFile(e.target.files[0])}/><button>Salvar teste</button></form>}
 <p role="status">{message}</p></main>
}
createRoot(document.getElementById('root')).render(<Harness/>);
