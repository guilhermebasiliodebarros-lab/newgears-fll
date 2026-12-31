import { doc, runTransaction } from 'firebase/firestore';
import { assertActiveSeason } from './teamProcesses.js';
import { versionId, MAX_OFFICIAL_GRIPPERS, validateCompetitionVersion, nextCompetitionVersion, competitionVersionEvent } from '../utils/competitionVersion.js';
const adapter={doc,runTransaction};

export async function saveOfficialCompetitionVersion({db,user,seasonId,expectedRevision,action,mutationId,selectedRobot,selectedGrippers=[],reason,confirmed,allowPending,store=adapter,now=()=>new Date()}) {
  if(user?.type!=='admin'||!versionId(seasonId)||!versionId(mutationId)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0)throw Error('Somente o técnico pode alterar a configuração oficial.');
  if(!['freeze','reopen'].includes(action)||confirmed!==true)throw Error('Confirme a alteração da configuração oficial.');
  if(action==='freeze'&&(!versionId(selectedRobot?.id)||!Array.isArray(selectedGrippers)||selectedGrippers.length>MAX_OFFICIAL_GRIPPERS||selectedGrippers.some(ref=>!versionId(ref?.id))))throw Error('Escolha versões válidas já registradas.');
  const requestKey=JSON.stringify([expectedRevision,action,selectedRobot?.id||'',selectedRobot?.mark||'',selectedGrippers.map(ref=>[ref.id,ref.mark]),String(reason||''),Boolean(allowPending)]);
  return store.runTransaction(db,async tx=>{
    const cycle=await assertActiveSeason(tx,db,seasonId,store);
    const header=store.doc(db,'teamSeasons',seasonId,'workspace','official-competition-version');
    const saved=(await tx.get(header)).data();
    if(saved&&saved.seasonId!==seasonId)throw Error('O registro pertence a outra temporada.');
    const previous=saved?validateCompetitionVersion(saved.record):null;
    if(saved?.mutationId===mutationId){
      if(saved.requestKey!==requestKey)throw Error('O registro já foi confirmado com outros dados. Abra uma nova ação.');
      return previous;
    }
    if((previous?.revision||0)!==expectedRevision)throw Error('A versão oficial mudou em outro acesso. Atualize antes de confirmar.');
    const readSource=async(collection,id)=>({ ...(await tx.get(store.doc(db,collection,id))).data(),id });
    const robots=action==='freeze'?[await readSource('robotVersions',selectedRobot.id)]:[];
    const attachments=action==='freeze'?await Promise.all(selectedGrippers.map(ref=>readSource('attachments',ref.id))):[];
    const record=nextCompetitionVersion({previous,expectedRevision,action,selectedRobot,selectedGrippers,reason,confirmed,allowPending,seasonId,robots,attachments,now:now()});
    const event=competitionVersionEvent(record,seasonId);
    const eventId='version-'+seasonId+'-'+String(record.revision).padStart(8,'0');
    const eventRef=store.doc(db,'events',eventId);
    if((await tx.get(eventRef)).data())throw Error('O histórico sofreu alteração. Atualize a oficina.');
    // Coach-only authoritative revision and immutable historical operational
    // event, with safe, existing read-only student projection.
    tx.set(header,{seasonId,title:'Versão oficial de competição',record,mutationId,requestKey});
    tx.set(eventRef,event);
    if(cycle.studentProjectionVersion===1)tx.set(store.doc(db,'studentAgenda',seasonId,'events',eventId),{...event,active:true});
    return record;
  });
}
