import {useEffect,useState} from 'react';
import {auth,db} from '../firebase';
import {usernameAccess} from '../services/usernameAccess.js';
import {approveStudentEnrollment,pendingStudentEnrollments,activateStudentStage} from '../services/studentEnrollment.js';

export default function StudentEnrollmentQueue({students=[]}){
  const [state,setState]=useState({enabled:false,requests:[],ready:false});
  const [selection,setSelection]=useState({});
  const [error,setError]=useState('');
  const [busy,setBusy]=useState('');
  const [message,setMessage]=useState('');
  const [registration,setRegistration]=useState(null);
  async function refresh(){try{setState({...await pendingStudentEnrollments({db,account:auth.currentUser}),ready:true});setError('');}catch(issue){setError(issue.message);}try{setRegistration((await usernameAccess('status')).signupOpen===true);}catch{setRegistration(null);}}
  useEffect(()=>{void refresh();},[]);
  const active=students.filter(student=>student.status==='active');
  if(!state.ready)return null;
  if(!state.enabled)return <section className="rounded-2xl border border-cyan-300/20 bg-black/20 p-5 space-y-3">
    <h3 className="font-bold text-white">Acesso dos alunos</h3>
    <p className="text-sm text-slate-300">A liberação fica desativada até a seletiva. Depois de cadastrar os escolhidos, habilite as solicitações de acesso. Cada vínculo ainda precisa de sua aprovação.</p>
    {error&&<p role="alert" className="text-sm text-red-200">{error}</p>}
    <button type="button" className="ng-button ng-button--primary" disabled={!active.length||Boolean(busy)} onClick={async()=>{
      if(!window.confirm('Ativar os módulos e as solicitações de acesso desta temporada, sem aprovar nenhum aluno automaticamente?'))return;
      setBusy('activation');setError('');
      try{await activateStudentStage({db,account:auth.currentUser,confirmedStudentId:active[0].id});await refresh();}
      catch(issue){setError(issue.message);}finally{setBusy('');}
    }}>Habilitar solicitações após a seleção</button>
  </section>;
  return <section className="rounded-2xl border border-cyan-300/20 bg-black/20 p-5 space-y-3">
    <div className="flex justify-between gap-3"><h3 className="font-bold text-white">Solicitações de acesso</h3><button type="button" className="ng-button" onClick={refresh}>Atualizar</button></div>
    <p className="text-sm text-slate-300">Após a seletiva, vincule o e-mail verificado de cada solicitação ao cadastro real do aluno. Nenhum acesso é concedido automaticamente.</p>
    {error&&<p role="alert" className="text-sm text-red-200">{error}</p>}
    <div className="rounded-xl border border-white/10 p-3 space-y-2">
      <strong>Cadastro de usuário e senha</strong>
      <p className="text-sm text-slate-300">{registration===null?'Serviço de cadastro ainda não configurado.':registration?'Cadastro aberto por até 30 dias. Feche assim que todos solicitarem acesso.':'Cadastro fechado. Abra somente após a seleção.'}</p>
      <button type="button" className="ng-button" disabled={registration===null||Boolean(busy)} onClick={async()=>{setBusy('registration');setError('');try{const r=await usernameAccess(registration?'closeRegistration':'openRegistration',{},auth.currentUser);setRegistration(r.signupOpen);setMessage(r.signupOpen?'Cadastro liberado por 30 dias.':'Cadastro fechado.');}catch(e){setError(e.message);}finally{setBusy('');}}}>{registration?'Fechar cadastro de novos usuários':'Abrir cadastro por 30 dias'}</button>
    </div>
    {message&&<p role="status" className="text-sm text-emerald-200">{message}</p>}
    {!state.requests.length&&<p className="text-xs text-gray-400">Nenhuma solicitação pendente.</p>}
    {state.requests.map(request=><div key={request.id} className="rounded-xl border border-white/10 p-3 space-y-2">
      <strong>{request.name}</strong><p className="break-all text-sm text-gray-400">{request.email}</p>
      <label className="block text-sm">Cadastro selecionado<select className="mt-1 w-full rounded-lg bg-slate-900 p-2" value={selection[request.id]||''} onChange={event=>setSelection({...selection,[request.id]:event.target.value})}><option value="">Selecione um aluno ativo</option>{active.map(student=><option key={student.id} value={student.id}>{student.name}{student.turma?' · '+student.turma:''}</option>)}</select></label>
      <button type="button" className="ng-button ng-button--primary" disabled={!selection[request.id]||Boolean(busy)} onClick={async()=>{
        const chosen=active.find(s=>s.id===selection[request.id]);
        if(!chosen||!window.confirm('Vincular '+request.email+' ao cadastro de '+chosen.name+'?'))return;
        setBusy(request.id);setError('');setMessage('');
        try{await approveStudentEnrollment({db,account:auth.currentUser,uid:request.id,studentId:chosen.id});setMessage('Acesso liberado para '+chosen.name+'.');await refresh();}catch(issue){setError(issue.message);}finally{setBusy('');}
      }}>Aprovar acesso</button>
    </div>)}
  </section>;
}
