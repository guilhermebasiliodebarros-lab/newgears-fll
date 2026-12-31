import {useEffect,useId,useState} from 'react';
import {HandHelping} from 'lucide-react';
import {InterfaceButton} from './InterfacePrimitives';
import {HELP_TOPICS,HELP_STATES,LEARNER_REFLECTIONS,MENTOR_REFLECTIONS,peerHelpVisible} from '../utils/peerHelp';
import {savePeerHelp,subscribePeerHelp} from '../services/peerHelp';
import './PeerHelp.css';

const firestoreStore={subscribe:subscribePeerHelp,save:savePeerHelp};
export default function PeerHelp({db,user,seasonId,students=[],student,skillStore,skillRefreshRevision,store=firestoreStore}){
  const coach=user?.type==='admin',owner=user?.studentId||user?.data?.id;
  const roster=coach?students.filter(s=>s?.id&&s.status!=='inactive'):[];
  const [rows,setRows]=useState([]),[status,setStatus]=useState('loading'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [learnerId,setLearnerId]=useState(coach?roster[0]?.id||'':owner);
  const [topic,setTopic]=useState('build'),[goal,setGoal]=useState('');
  const id=useId();
  const [refresh,setRefresh]=useState(0);
  const [skillLevels,setSkillLevels]=useState({});
  const candidateIds=coach&&rows.some(row=>row.status==='requested')?roster.map(s=>s.id).sort().join('/'):'';
  useEffect(()=>{
    let live=true;setSkillLevels({});
    const subscriptions=skillStore?candidateIds.split('/').filter(Boolean).map(studentId=>{
      const update=levels=>{if(live)setSkillLevels(previous=>({...previous,[studentId]:levels}));};
      try{return skillStore.subscribe({db,seasonId,studentId,includeHistory:false,confirmedOnly:true,onData:record=>update(record?.levels||null),onUnconfirmed:()=>update(null),onError:()=>update(null)});}catch{return null;}
    }):[];
    return()=>{live=false;subscriptions.forEach(stop=>stop?.());};
  },[db,seasonId,skillStore,candidateIds,skillRefreshRevision]);
  useEffect(()=>{
    let live=true;
    const waiting=()=>{if(live){setRows([]);setStatus('loading');}};
    const failed=()=>{if(live){setRows([]);setStatus('unavailable');}};
    try{
      const off=store.subscribe({db,user,seasonId,onData:records=>{if(live){setRows(records.filter(record=>peerHelpVisible(record,owner,coach)));setStatus('ready');}},onUnconfirmed:waiting,onError:failed});
      return ()=>{live=false;off?.();};
    }catch{failed();return ()=>{live=false;};}
  },[db,seasonId,store,coach,owner,refresh]); // scope changes remount the component
  async function perform(input){
    if(busy||status!=='ready')return;
    setBusy(true);setError('');
    try{await store.save({db,user,seasonId,...input});if(input.action==='create')setGoal('');setRefresh(v=>v+1);}
    catch(reason){setError(reason?.message||'Não foi possível salvar. Nenhuma alteração foi confirmada.');}
    finally{setBusy(false);}
  }
  const currentLearner=coach?(roster.find(s=>s.id===learnerId)?.id||roster[0]?.id||''):student?.id===owner?owner:'';
  return <section className="peer-help" aria-label="Central de ajuda entre alunos">
    <header><h3><HandHelping size={20}/> Central de ajuda entre alunos</h3><p>Quem já conhece uma técnica pode praticar ensinando, e quem quer aprender pode pedir ajuda. A participação e as reflexões são voluntárias; não geram XP ou classificação.</p><p>Somente o técnico e os participantes veem o registro técnico da dupla. Não coloque detalhes pessoais ou avaliações sobre colegas.</p></header>
    {status==='loading'&&<p role="status" className="ng-status-note">Aguardando confirmação dos registros…</p>}
    {status==='unavailable'&&<div role="alert" className="ng-status-note">Central indisponível. As permissões da temporada ou a conexão ainda não permitem acessar os registros. Nenhuma alteração foi confirmada. <InterfaceButton onClick={()=>setRefresh(v=>v+1)}>Tentar novamente</InterfaceButton></div>}
    {status==='ready'&&<>
      <form className="peer-help__form" onSubmit={e=>{e.preventDefault();perform({action:'create',learnerId:currentLearner,topic,goal});}}>
        <h4>{coach?'Registrar pedido junto ao aluno':'Pedir ajuda para praticar'}</h4>
        {coach&&<label htmlFor={id+'learner'}>Integrante que quer praticar<select id={id+'learner'} value={currentLearner} disabled={busy} onChange={e=>setLearnerId(e.target.value)}>{roster.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>}
        <label htmlFor={id+'topic'}>Área da prática<select id={id+'topic'} value={topic} disabled={busy} onChange={e=>setTopic(e.target.value)}>{Object.entries(HELP_TOPICS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
        <label htmlFor={id+'goal'}>Meta técnica do treino<textarea id={id+'goal'} rows={2} maxLength={240} value={goal} disabled={busy} onChange={e=>setGoal(e.target.value)} placeholder="Ex.: aprender a testar um sensor e explicar o ajuste." required minLength={3}/></label>
        <button type="submit" className="ng-button ng-button--primary" disabled={busy||!currentLearner||goal.trim().length<3}>Registrar pedido de ajuda</button>
      </form>
      <h4>{coach?'Pedidos e duplas da temporada':'Meus pedidos e práticas em dupla'}</h4>
      {rows.length===0&&<p className="ng-status-note">Nenhum pedido registrado. Comece com uma meta de prática.</p>}
      {rows.slice().sort((a,b)=>Number(['reviewed','cancelled'].includes(a.status))-Number(['reviewed','cancelled'].includes(b.status))||String(a.practiceDate).localeCompare(String(b.practiceDate))).map(row=><HelpCard key={row.id+':'+row.revision} {...{row,coach,owner,roster,busy,perform,skillLevels}}/>)}
    </>}
    {error&&<p role="alert" className="ng-error">{error}</p>}
  </section>;
}
function HelpCard({row,coach,owner,roster,busy,perform,skillLevels}){
  const id=useId(),[mentorId,setMentorId]=useState(''),[date,setDate]=useState(''),[reflection,setReflection]=useState('');
  const ownLearner=row.learnerId===owner;
  const options=ownLearner?LEARNER_REFLECTIONS:MENTOR_REFLECTIONS;
  const ownReflection=ownLearner?row.learnerReflection:row.mentorReflection;
  const candidateLabel=student=>{const level=skillLevels[student.id]?.[row.topic];return student.name+(level==='sharing'?' · Pode compartilhar':level==='confident'?' · Consegue explicar':' · A combinar');};
  const action=(name,extras={})=>perform({action:name,id:row.id,expectedRevision:row.revision,...extras});
  return <article className="peer-help__card">
    <div className="peer-help__card-heading"><div><h4>{HELP_TOPICS[row.topic]}</h4><p>{row.goal}</p></div><span className="ng-badge">{HELP_STATES[row.status]}</span></div>
    <dl><div><dt>Quem vai praticar</dt><dd>{row.learnerName}</dd></div><div><dt>Quem vai orientar</dt><dd>{row.mentorName||'A combinar com o técnico'}</dd></div><div><dt>Data da prática</dt><dd>{row.practiceDate?row.practiceDate.split('-').reverse().join('/'):'A combinar'}</dd></div></dl>
    {row.status!=='requested'&&row.mentorId&&<div className="peer-help__reflections"><p><strong>Reflexão de quem praticou:</strong> {LEARNER_REFLECTIONS[row.learnerReflection]||'Não registrada'}</p><p><strong>Reflexão de quem orientou:</strong> {MENTOR_REFLECTIONS[row.mentorReflection]||'Não registrada'}</p></div>}
    {coach&&row.status==='requested'&&<form className="peer-help__actions" onSubmit={e=>{e.preventDefault();action('assign',{mentorId,practiceDate:date});}}><p>Converse com os dois integrantes antes de combinar a prática. Os níveis confirmados da trilha ajudam a escolher alguém que consiga explicar o tema; nenhuma dupla é criada automaticamente.</p><label htmlFor={id+'mentor'}>Colega que aceitou orientar<select id={id+'mentor'} value={mentorId} onChange={e=>setMentorId(e.target.value)} required disabled={busy}><option value="">Escolher integrante</option>{roster.filter(s=>s.id!==row.learnerId).map(s=><option key={s.id} value={s.id}>{candidateLabel(s)}</option>)}</select></label><label htmlFor={id+'date'}>Data combinada<input id={id+'date'} type="date" value={date} disabled={busy} onChange={e=>setDate(e.target.value)} required/></label><button type="submit" className="ng-button ng-button--primary" disabled={!mentorId||!date||busy}>Combinar dupla</button></form>}
    {!coach&&row.status==='scheduled'&&<p>Se não puder participar, combine outra oportunidade com o técnico.</p>}
    {!coach&&row.status==='scheduled'&&!ownReflection&&<form className="peer-help__actions" onSubmit={e=>{e.preventDefault();action('reflect',{reflection});}}><label htmlFor={id+'reflection'}>Minha reflexão (opcional)<select id={id+'reflection'} value={reflection} disabled={busy} required onChange={e=>setReflection(e.target.value)}><option value="">Escolher uma experiência</option>{Object.entries(options).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></label><button type="submit" className="ng-button ng-button--primary" disabled={!reflection||busy}>Registrar minha reflexão</button></form>}
    {coach&&row.status==='scheduled'&&<div className="peer-help__actions"><p>Confirme após conversar com a dupla. Não é necessário exigir reflexões.</p><InterfaceButton disabled={busy} onClick={()=>action('review')}>Confirmar acompanhamento</InterfaceButton></div>}
    {(coach&&['requested','scheduled'].includes(row.status)||!coach&&ownLearner&&row.status==='requested')&&<InterfaceButton disabled={busy} onClick={()=>action('cancel')}>{coach?'Encerrar sem conclusão':'Retirar meu pedido'}</InterfaceButton>}
  </article>;
}
