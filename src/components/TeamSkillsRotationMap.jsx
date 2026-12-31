import {useEffect,useState} from 'react';
import {RotateCcw, Compass} from 'lucide-react';
import {planSkillsRotation, ROTATION_SKILLS, ROTATION_LEVEL_LABELS} from '../utils/skillsRotationMap';
import {InterfaceButton} from './InterfacePrimitives';

const labels={...ROTATION_LEVEL_LABELS,missing:'Sem registro',pending:'Aguardando',unavailable:'Indisponível'};
export default function TeamSkillsRotationMap({db,seasonId,roster,store,onNavigate,onSelect,editing,refreshRevision}) {
  const [records,setRecords]=useState({});
  // Stable, individually scoped read listeners; no private coaching history or collection scan.
  const ids=roster.map(s=>s.id).sort().join('/');
  useEffect(()=>{
    let active=true;
    setRecords({});
    const subscriptions=ids.split('/').filter(Boolean).map(studentId=>{
      const update=(state,record=null)=>{if(active)setRecords(previous=>({...previous,[studentId]:{state,record}}));};
      try{return store.subscribe({db,studentId,seasonId,includeHistory:false,confirmedOnly:true,
        onData:record=>update('ready',record),onError:()=>update('unavailable'),onUnconfirmed:()=>update('pending')});}
      catch{update('unavailable');return null;}
    });
    return()=>{active=false;subscriptions.forEach(unsubscribe=>unsubscribe?.());};
  },[db,seasonId,ids,store,refreshRevision]);
  const {rows,domainCounts,stationCounts}=planSkillsRotation(roster,records);
  return <section className="skill-rotation-map" aria-label="Mapa coletivo de habilidades">
    <div className="skill-rotation-map__heading">
      <div><h3><Compass size={18}/>Mapa de habilidades e rodízio</h3><p>Visão reservada ao técnico. Use registros confirmados desta temporada para planejar oportunidades de prática. “A observar” não significa dificuldade.</p></div>
      {onNavigate&&<InterfaceButton disabled={editing} onClick={()=>onNavigate('rotation')}><RotateCcw size={16}/>Planejar rodízio</InterfaceButton>}
    </div>
    <div className="skill-rotation-map__summary">{ROTATION_SKILLS.map(domain=>{
      const count=domainCounts[domain.id];
      return <article key={domain.id}><h4>{domain.label}</h4><dl className="skill-rotation-map__counts"><div><dt>Em prática</dt><dd>{count.learning}</dd></div><div><dt>A observar</dt><dd>{count.unobserved}</dd></div><div><dt>Já explicam</dt><dd>{count.confident+count.sharing}</dd></div><div><dt>Sem registro</dt><dd>{count.missing}</dd></div><div><dt>A confirmar</dt><dd>{count.pending+count.unavailable}</dd></div><div><dt>Sugestões</dt><dd>{count.suggested}</dd></div></dl></article>;
    })}</div>
    <p className="ng-status-note">Sugestões por estação: {Object.entries(stationCounts).map(([key,value])=>key+': '+value).join(' · ')}. Não são vagas, notas nem atribuições automáticas. Combine a próxima experiência com o aluno.</p>
    <div className="skill-rotation-map__rows">
      {rows.map(({student,levels,state,suggestion})=><article className="skill-rotation-map__row" key={student.id}>
        <div className="skill-rotation-map__person"><h4>{student.name}</h4><p>Estação atual: {student.station||'A combinar'}</p><InterfaceButton disabled={editing} onClick={()=>onSelect(student.id)}>Abrir trilha individual</InterfaceButton></div>
        <dl className="skill-rotation-map__levels">{ROTATION_SKILLS.map(domain=><div key={domain.id}><dt>{domain.label}</dt><dd data-level={levels[domain.id]}>{labels[levels[domain.id]]}</dd></div>)}</dl>
        <div className="skill-rotation-map__suggestion"><strong>{suggestion?'Sugestão: '+suggestion.label:'Sem sugestão confirmada'}</strong><p>{suggestion?suggestion.reason:state==='unavailable'?'Registro indisponível. Verifique a conexão e as permissões.':'Aguardando confirmação do registro.'}</p>{suggestion&&<p>{suggestion.activity}{suggestion.preferred?' Considera a frente combinada no registro.':''}</p>}</div>
      </article>)}
    </div>
  </section>;
}
