import {doc,collection,query,where,getDocsFromServer,getDocFromServer,runTransaction,serverTimestamp} from 'firebase/firestore';
import {loadSecuritySession} from './securitySession.js';
import {validateReportDetails,validateReportFile,validateReportBytes,REPORT_FILE_TYPES} from '../utils/weeklyReports.js';
import {belongsToStudent} from '../utils/workflowImprovements.js';

export const FREE_REPORT_FILE_LIMIT=512*1024;
const MODE='firestore-small';
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,340}$/.test(id);
const safeName=name=>String(name).replace(/[\/\\\x00-\x1f]/g,'_').slice(0,240);
function encode(bytes){let value='';for(let offset=0;offset<bytes.length;offset+=8192)value+=String.fromCharCode(...bytes.subarray(offset,offset+8192));return btoa(value);}
function decode(data){return Uint8Array.from(atob(data),c=>c.charCodeAt(0));}
async function getSession(db,account){const {user}=await loadSecuritySession(db,account);const w=(await getDocFromServer(doc(db,'settings','workspace_season'))).data();return {user,enabled:w?.studentProjectionVersion===1,workspace:w};}
export async function freeReportsEnabled(db,account){return (await getSession(db,account)).enabled;}
export async function saveFreeReport({db,account,id,details,file,expectedRevision,onProgress=()=>{}}){
 const {user,enabled}=await getSession(db,account);
 if(!enabled)throw Error('O envio gratuito ainda não foi ativado.');
 const clean=validateReportDetails(details);
 const season=(await getDocFromServer(doc(db,'settings','workspace_season'))).data().activeSeasonId;
 if(!id&&user.role!=='student')throw Error('A publicação é feita pelo aluno em seu próprio perfil.');
 const reportId=id||season+'__'+user.uid+'__'+clean.weekStart;
 if(!validId(reportId))throw Error('Identificador inválido.');
 let attachment=null;
 if(file){
   if(file.size>FREE_REPORT_FILE_LIMIT)throw Error('O arquivo precisa ter até 512 KB para manter o armazenamento gratuito. Comprima o PDF/Word ou envie somente o resumo.');
   const extension=validateReportFile(file),bytes=new Uint8Array(await file.arrayBuffer());
   validateReportBytes(bytes,extension);
   attachment={fileName:safeName(file.name),fileExtension:extension,fileType:REPORT_FILE_TYPES[extension],fileSize:bytes.length,data:encode(bytes)};
 }
 if(user.role==='student'&&!clean.description&&!attachment&&!id)throw Error('Escreva um resumo ou selecione um documento.');
 const ref=doc(db,'weeklyReports',reportId),fileRef=doc(db,'weeklyReportDocuments',reportId);
 const report=await runTransaction(db,async tx=>{
   const [cycle,previousSnapshot]=await Promise.all([tx.get(doc(db,'settings','workspace_season')),tx.get(ref)]);
   if(cycle.data().activeSeasonId!==season||cycle.data().transitionLock||cycle.data().studentProjectionVersion!==1)throw Error('A temporada mudou. Atualize a página.');
   const previous=previousSnapshot.data();
   if(previous){
     if(previous.storageMode!==MODE)throw Error('Este relatório usa o armazenamento anterior. Consulte o técnico.');
     if(user.role!=='admin'&&previous.userId!==user.uid)throw Error('O relatório pertence a outro aluno.');
     if(previous.status==='withdrawn')throw Error('Este relatório foi retirado.');
     if(!id||expectedRevision!==previous.revision){const e=Error('O relatório mudou. Reabra a edição.');e.code='record-conflict';e.currentRecord=previous;throw e;}
     if(previous.seasonId!==season||previous.weekStart!==clean.weekStart)throw Error('Mantenha a semana e a temporada do relatório original.');
   }
   const owner=previous?{id:previous.studentId,name:previous.studentName}:{id:user.studentId,name:user.name};
   const newLinks=clean.linkedTaskIds.filter(taskId=>!previous?.linkedTaskIds?.includes(taskId));
   for(const taskId of newLinks){
     const task=(await tx.get(doc(db,'tasks',taskId))).data();
     if(!task||task.status!=='done'||task.seasonId!==season||!belongsToStudent(task,owner))throw Error('Vincule apenas tarefas concluídas da sua participação.');
   }
   const now=new Date().toISOString();
   const record=previous?{...previous,...clean,revision:previous.revision+1,updatedAt:now}:{
     ...clean,userId:user.uid,studentId:user.studentId,studentName:user.name,studentEmail:user.email,
     createdAt:now,updatedAt:now,revision:1,emailStatus:'not_configured',seasonId:season,storageMode:MODE,status:'active',fileName:'',fileExtension:'',fileType:'',fileSize:0,fileRevision:0
   };
   if(attachment){
     const {data,...meta}=attachment;
     Object.assign(record,meta,{fileRevision:record.fileRevision+1});
     tx.set(fileRef,{data,userId:record.userId,studentId:record.studentId,fileRevision:record.fileRevision});
   }
   tx.set(ref,record);
   return {...record,id:reportId};
 });
 onProgress(100);return {report};
}
async function ownedReport(db,account,id){
 const {user}=await getSession(db,account);
 const record=(await getDocFromServer(doc(db,'weeklyReports',id))).data();
 if(!record||record.storageMode!==MODE||record.status==='withdrawn'||(user.role!=='admin'&&record.userId!==user.uid))throw Error('Relatório privado indisponível.');
 return {user,record};
}
export async function getFreeReportFile({db,account,id}){
 const {record}=await ownedReport(db,account,id);
 if(!record.fileRevision)throw Error('Este relatório não tem arquivo.');
 const stored=(await getDocFromServer(doc(db,'weeklyReportDocuments',id))).data();
 if(!stored||stored.fileRevision!==record.fileRevision)throw Error('A versão do documento mudou.');
 const bytes=decode(stored.data);
 if(bytes.byteLength!==record.fileSize)throw Error('Arquivo incompleto.');
 validateReportBytes(bytes,record.fileExtension);
 return {blob:new Blob([bytes],{type:record.fileType}),name:record.fileName};
}
export async function withdrawFreeReport({db,account,id}){
 const {user}=await ownedReport(db,account,id);
 const ref=doc(db,'weeklyReports',id);
 await runTransaction(db,async tx=>{
   const record=(await tx.get(ref)).data();
   if(!record||record.status==='withdrawn'||(user.role!=='admin'&&record.userId!==user.uid))throw Error('Relatório indisponível.');
   tx.update(ref,{status:'withdrawn',updatedAt:new Date().toISOString(),revision:record.revision+1});
 });
 return {withdrawn:true};
}
export async function markFreeReportRead({db,account,id}){
 const {user}=await ownedReport(db,account,id);
 const ref=doc(db,'weeklyReportReads',user.uid,'reports',id);
 await runTransaction(db,async tx=>{const old=await tx.get(ref);if(!old.exists())tx.set(ref,{readAt:serverTimestamp()});});
 return {read:true};
}

export async function loadFreeReportExpectations({db,account,seasonId,weekStart}){
 const {user,enabled,workspace}=await getSession(db,account);
 if(!enabled||user.role!=='admin'||workspace.activeSeasonId!==seasonId||!/^\d{4}-\d{2}-\d{2}$/.test(weekStart))throw Error('Confira a temporada e semana.');
 const rows=await getDocsFromServer(collection(db,'weeklyReportExemptions',seasonId,'weeks',weekStart,'members'));
 return {exemptions:Object.fromEntries(rows.docs.filter(row=>row.data().exempt).map(row=>[row.id,row.data()]))};
}
export async function saveFreeReportExemption({db,account,seasonId,weekStart,studentId,exempt,reason}){
 const {user,enabled,workspace}=await getSession(db,account);
 if(!enabled||user.role!=='admin'||workspace.activeSeasonId!==seasonId||!validId(studentId)||!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)||typeof exempt!=='boolean')throw Error('Confira a temporada, aluno e semana.');
 const clean=String(reason||'').trim();
 if(exempt&&(clean.length<3||clean.length>300))throw Error('Informe o motivo da dispensa.');
 await runTransaction(db,async tx=>{
   const person=await tx.get(doc(db,'students',studentId));
   if(!person.exists())throw Error('Aluno não encontrado.');
   tx.set(doc(db,'weeklyReportExemptions',seasonId,'weeks',weekStart,'members',studentId),{exempt,reason:exempt?clean:'',updatedBy:user.uid,updatedAt:serverTimestamp()});
 });
 return loadFreeReportExpectations({db,account,seasonId,weekStart});
}
