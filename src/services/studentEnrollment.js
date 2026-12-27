import {collection,doc,getDocFromServer,getDocsFromServer,query,where,runTransaction,serverTimestamp} from 'firebase/firestore';
import {loadSecuritySession} from './securitySession.js';
const id=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(value);
const normalize=email=>String(email||'').trim().toLowerCase();

export async function requestStudentEnrollment({db,account,name}){
  if(!account?.emailVerified||!id(account.uid)||!normalize(account.email))throw Error('Entre com um e-mail verificado.');
  name=String(name||account.displayName||'').trim();
  if(name.length<3||name.length>120)throw Error('Informe seu nome completo.');
  const ref=doc(db,'studentEnrollmentRequests',account.uid);
  return runTransaction(db,async transaction=>{
    const previous=await transaction.get(ref);
    if(previous.exists())return previous.data().status;
    transaction.set(ref,{uid:account.uid,email:normalize(account.email),name,status:'pending',createdAt:serverTimestamp()});
    return 'pending';
  });
}

export async function pendingStudentEnrollments({db,account}){
  const {user}=await loadSecuritySession(db,account);
  if(user.role!=='admin')throw Error('Apenas o técnico pode aprovar acessos.');
  const settings=(await getDocFromServer(doc(db,'settings','workspace_season'))).data();
  if(settings?.studentProjectionVersion!==1)return {enabled:false,requests:[]};
  const requests=await getDocsFromServer(query(collection(db,'studentEnrollmentRequests'),where('status','==','pending')));
  return {enabled:true,requests:requests.docs.map(snapshot=>({...snapshot.data(),id:snapshot.id}))};
}

export async function approveStudentEnrollment({db,account,uid,studentId}){
  const {user}=await loadSecuritySession(db,account);
  if(user.role!=='admin'||!id(uid)||!id(studentId))throw Error('Confira o aluno selecionado.');
  const requestRef=doc(db,'studentEnrollmentRequests',uid),studentRef=doc(db,'students',studentId);
  const bindingRef=doc(db,'studentEnrollmentBindings',studentId),verifiedRef=doc(db,'securityVerifiedMembers',uid),legacyRef=doc(db,'weeklyReportMembers',uid);
  // The grant is atomic. Both ACL records and one unique student binding
  // must exist in the exact approved state for any of the writes to pass.
  return runTransaction(db,async transaction=>{
    const [request,student,binding]=await Promise.all([transaction.get(requestRef),transaction.get(studentRef),transaction.get(bindingRef)]);
    if(!request.exists()||request.data().status!=='pending'||!student.exists()||student.data().status!=='active')throw Error('Confira se a solicitação e o cadastro continuam ativos.');
    if(binding.exists())throw Error('Este aluno já tem uma conta vinculada. Confira o cadastro antes de continuar.');
    const email=normalize(request.data().email),name=student.data().name;
    const membership={email,active:true,role:'student',studentId,name};
    transaction.update(requestRef,{status:'approved',studentId,approvedBy:user.uid,approvedAt:serverTimestamp()});
    transaction.set(bindingRef,{uid,email,studentId,approvedBy:user.uid,approvedAt:serverTimestamp()});
    transaction.set(verifiedRef,membership);
    transaction.set(legacyRef,membership);
    return {studentId,uid,name};
  });
}

// Enable the student modules only when the selected roster is ready. The
// paired marker is denied by older rules, so this cannot silently activate
// a half-deployed version of the site.
export async function activateStudentStage({db,account,confirmedStudentId}){
  const {user}=await loadSecuritySession(db,account);
  if(user.role!=='admin'||!id(confirmedStudentId))throw Error('Selecione um aluno ativo da equipe.');
  return runTransaction(db,async tx=>{
    const settingsRef=doc(db,'settings','workspace_season');
    const [settings,student]=await Promise.all([tx.get(settingsRef),tx.get(doc(db,'students',confirmedStudentId))]);
    const w=settings.data();
    if(!w?.activeSeasonId||w.transitionLock||student.data()?.status!=='active')throw Error('Conclua a seleção antes de habilitar os acessos.');
    tx.set(doc(db,'studentStageControl',w.activeSeasonId),{version:1,seasonId:w.activeSeasonId,activatedBy:user.uid,activatedAt:serverTimestamp(),confirmedStudentId});
    tx.update(settingsRef,{studentProjectionVersion:1});
    return true;
  });
}
