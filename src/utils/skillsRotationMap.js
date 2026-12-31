// Read-only planning suggestions from confirmed, season-specific coaching records.
export const ROTATION_SKILLS = [
  {id:'build', label:'Montagem', station:'Engenharia', activity:'Montar e testar um mecanismo em dupla.'},
  {id:'code', label:'Programação', station:'Engenharia', activity:'Programar uma ação e explicar como foi testada.'},
  {id:'research', label:'Inovação', station:'Inovação', activity:'Investigar uma hipótese e registrar o resultado.'},
  {id:'present', label:'Apresentação', station:'Gestão', activity:'Explicar uma decisão do treino e responder a perguntas.'},
];
export const ROTATION_LEVEL_LABELS={unobserved:'A observar',learning:'Em prática',confident:'Consegue explicar',sharing:'Pode compartilhar'};
export function planSkillsRotation(roster, records={}) {
  const domainCounts=Object.fromEntries(ROTATION_SKILLS.map(d=>[d.id,{unobserved:0,learning:0,confident:0,sharing:0,missing:0,unavailable:0,pending:0,suggested:0}]));
  const stationCounts={Engenharia:0,Inovação:0,Gestão:0};
  const rows=[];
  const active=roster.filter(s=>s?.id&&s.status!=='inactive').slice().sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'pt-BR')||a.id.localeCompare(b.id));
  for(const student of active){
    const entry=records[student.id];
    let state=entry?.state||'pending';
    const record=entry?.record;
    if(state==='ready'&&record&&ROTATION_SKILLS.some(d=>!Object.hasOwn(ROTATION_LEVEL_LABELS,record.levels?.[d.id])))state='unavailable';
    const levels=Object.fromEntries(ROTATION_SKILLS.map(d=>[d.id,state!=='ready'?state:record?record.levels[d.id]:'missing']));
    ROTATION_SKILLS.forEach(d=>{domainCounts[d.id][levels[d.id]]++;});
    let suggestion=null;
    if(state==='ready'){
      const practice=ROTATION_SKILLS.filter(d=>levels[d.id]==='learning');
      const explore=ROTATION_SKILLS.filter(d=>levels[d.id]==='unobserved');
      const candidates=practice.length?practice:explore.length?explore:ROTATION_SKILLS;
      const preference=record?.rotation;
      // Preserve stated intent when it matches an appropriate opportunity. Otherwise
      // diversify station exposure and distribute suggestions across the group.
      const ordered=[...candidates].sort((a,b)=>
        Number(b.station===preference)-Number(a.station===preference)||
        Number(a.station===student.station)-Number(b.station===student.station)||
        stationCounts[a.station]-stationCounts[b.station]||
        domainCounts[a.id].suggested-domainCounts[b.id].suggested);
      const domain=ordered[0];
      const reason=!record?'Sem registro confirmado: primeira experiência para observar, sem supor dificuldade.'
        :practice.length?'Experiência em prática: repetir com apoio e registrar o avanço.'
        :explore.length?'Ainda não observado: experimentar e registrar o que aprendeu.'
        :'Experiências registradas: aprofundar ou compartilhar o aprendizado.';
      suggestion={...domain,reason,preferred:domain.station===preference};
      stationCounts[domain.station]++;
      domainCounts[domain.id].suggested++;
    }
    rows.push({student,levels,state,suggestion});
  }
  return {rows,domainCounts,stationCounts};
}
