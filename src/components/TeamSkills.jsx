import { useEffect, useId, useState } from 'react';
import { BookOpen, Compass, Lightbulb, RotateCcw, Save } from 'lucide-react';
import { emptySkills, ROTATION_OPTIONS, SKILLS, SKILL_LEVELS, suggestedPractice, validateSkills } from '../utils/teamSkills';
import { saveTeamSkills, subscribeTeamSkills } from '../services/teamSkills';
import { InterfaceButton } from './InterfacePrimitives';
import './TeamSkills.css';

const defaultStore={subscribe:subscribeTeamSkills,save:saveTeamSkills};
export default function TeamSkills({db,user,seasonId,students=[],student,onNavigate,store=defaultStore}) {
  const coach=user?.type==='admin';
  const roster=coach?students.filter(item=>item?.id&&item.status!=='inactive'):[];
  const [selection,setSelection]=useState('');
  const [editing,setEditing]=useState(false);
  const subject=coach?(roster.find(item=>item.id===selection)||roster[0]):(user?.type==='student' && student?.id && student.id===(user.studentId||user.data?.id) ? student:null);
  const selectId=useId();
  return <section className="ng-panel team-skills" aria-label="Mapa de desenvolvimento">
    <header className="ng-section-header"><div><p className="ng-eyebrow"><Compass size={16}/>Trilha de aprendizado</p><h2>{coach?'Mapa de desenvolvimento':'Minha trilha de desenvolvimento'}</h2><p>Cada pessoa tem seu ritmo. Este registro serve para combinar experiências e identificar próximos passos, sem notas, ranking, XP ou seleção automática.</p></div></header>
    {coach&&roster.length>0&&<div className="team-skills__select"><label htmlFor={selectId}>Escolha um integrante</label><select id={selectId} disabled={editing} value={subject?.id||''} onChange={event=>setSelection(event.target.value)}>{roster.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select>{editing&&<small>Salve ou descarte o rascunho antes de trocar de integrante.</small>}</div>}
    {!subject||!seasonId?<p className="ng-status-note">{coach?'O mapa fica disponível quando houver integrantes ativos na temporada.':'Seu mapa ficará disponível quando o acesso de aluno estiver confirmado.'}</p>:<IndividualSkills key={seasonId+'/'+subject.id+'/'+String(coach)} {...{db,user,seasonId,subject,coach,store,onNavigate}} onEditing={setEditing}/>}
  </section>;
}

function IndividualSkills({db,user,seasonId,subject,coach,store,onNavigate,onEditing}) {
  const [confirmed,setConfirmed]=useState(null);
  const [draft,setDraft]=useState(null);
  const [base,setBase]=useState(0);
  const [state,setState]=useState('loading');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const id=useId();
  useEffect(()=>{
    let live=true;
    try{
      const unsubscribe=store.subscribe({db,studentId:subject.id,seasonId,onData:record=>{if(live){setConfirmed(record);setState('ready');setError('');}},onError:()=>{if(live){setConfirmed(null);setDraft(null);setState('error');setError('Não foi possível acessar este registro. Confira sua conexão e as permissões.');}}});
      return ()=>{live=false; unsubscribe?.();};
    }catch{setState('error');setError('Não foi possível acessar este registro.');return ()=>{live=false;};}
  },[db,seasonId,subject.id,store]);
  useEffect(()=>{onEditing(Boolean(draft));return ()=>onEditing(false);},[draft,onEditing]);
  const current=draft||confirmed||emptySkills();
  const conflict=Boolean(draft)&&(confirmed?.revision||0)!==base;
  function change(key,value){
    if(!coach||busy||state!=='ready')return;
    if(!draft)setBase(confirmed?.revision||0);
    setDraft({...current,[key]:value});
    setError('');
  }
  async function save(){
    if(!coach||!draft||conflict||busy)return;
    setBusy(true);setError('');
    try{const record=validateSkills(draft);const revision=await store.save({db,user,studentId:subject.id,seasonId,record,expectedRevision:base});
      setConfirmed({...record,revision});setDraft(null);
    }catch(reason){setError(reason.message||'Não foi possível salvar.');}
    finally{setBusy(false);}
  }
  if(state==='loading')return <p role="status">Abrindo sua trilha…</p>;
  if(state==='error')return <p role="alert" className="ng-error">{error}</p>;
  const suggestion=suggestedPractice(current);
  const disabled=!coach||busy;
  return <div className="team-skills__body">
    <div className="team-skills__subject"><div><strong>{subject.name}</strong><p>Estação atual: {subject.station||'A combinar'}</p></div><span className="ng-badge">{confirmed?'Registro confirmado':'Primeira conversa'}</span></div>
    {!confirmed&&!coach&&<p className="ng-status-note">O técnico ainda não registrou sua trilha. Você pode conversar sobre uma experiência que quer tentar.</p>}
    <div className="team-skills__grid">{SKILLS.map(([key,title,description])=><article className="team-skills__skill" key={key}><h3>{title}</h3><p>{description}</p>{coach?<label htmlFor={id+key}><span>Experiência observada</span><select id={id+key} value={current.levels[key]} disabled={disabled} onChange={event=>change('levels',{...current.levels,[key]:event.target.value})}>{Object.entries(SKILL_LEVELS).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>:<span className="team-skills__level">{SKILL_LEVELS[current.levels[key]]}</span>}</article>)}</div>
    <div className="team-skills__reflection"><div><h3><Lightbulb size={17}/>O que vamos desenvolver?</h3><p>Use exemplos do treino. Evite comparações, punições ou detalhes pessoais.</p></div>{[['strength','Algo que já está dando certo'],['nextStep','Um próximo passo possível'],['goal','Meta combinada para os próximos treinos']].map(([key,label])=><div key={key}><label htmlFor={id+key}>{label}</label>{coach?<textarea id={id+key} value={current[key]} disabled={disabled} maxLength={350} rows={3} onChange={event=>change(key,event.target.value)} placeholder="Registre uma observação positiva ou um próximo passo concreto."/>:<p className="team-skills__note">{current[key]||'A combinar no treino.'}</p>}</div>)}</div>
    <div className="team-skills__rotation"><div><h3><RotateCcw size={17}/>Experimentar outra frente</h3><p>Esta é uma intenção de prática para conversar com a equipe; não altera o rodízio ou a especialidade.</p></div>{coach?<label htmlFor={id+'rotation'}>Frente que queremos explorar<select id={id+'rotation'} value={current.rotation} disabled={disabled} onChange={event=>change('rotation',event.target.value)}>{Object.entries(ROTATION_OPTIONS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>:<strong>{ROTATION_OPTIONS[current.rotation]}</strong>}{onNavigate&&coach&&<InterfaceButton onClick={()=>onNavigate('rotation')}>Ver rodízio</InterfaceButton>}</div>
    <aside className="team-skills__idea"><BookOpen size={20}/><div><strong>Ideia para o próximo treino: {suggestion.title}</strong><p>{suggestion.description} É apenas uma sugestão, não uma avaliação.</p></div></aside>
    {conflict&&<p className="ng-error" role="alert">Há uma versão mais recente. Abra a versão confirmada para continuar.</p>}
    {error&&<p className="ng-error" role="alert">{error}</p>}
    {coach&&draft&&<footer className="team-skills__actions"><InterfaceButton disabled={busy} onClick={()=>{setDraft(null);setError('');}}>Descartar rascunho</InterfaceButton><InterfaceButton variant="primary" disabled={busy||conflict} onClick={save}><Save size={16}/>{busy?'Salvando…':'Salvar desenvolvimento'}</InterfaceButton></footer>}
  </div>;
}
