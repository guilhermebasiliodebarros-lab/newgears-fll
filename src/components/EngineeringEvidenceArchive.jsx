import { useState } from 'react';
import { Camera, GitBranch, Wrench, CheckCircle2, ClipboardList, AlertCircle } from 'lucide-react';
import { engineeringRecords } from '../utils/engineeringEvidence';
import { currentCompetitionVersion, versionReferenceWarning } from '../utils/competitionVersion';
import CompetitionVersionPanel from './CompetitionVersionPanel';

export default function EngineeringEvidenceArchive({ robotVersions = [], attachments = [], seasonId, isAdmin = false, onOpenRobot, onOpenAttachment, onOpenRobotEdit, onOpenAttachmentEdit, onOpenDiary, onOpenTraining, versionEvents=[], versionEventsReady=false, versionSourcesReady=false, db, user, onSaveVersion, preview=false }) {
  const [filter, setFilter] = useState('all');
  const all = engineeringRecords(robotVersions, attachments, seasonId);
  const officialVersion=currentCompetitionVersion(versionEvents,seasonId);
  const pending = all.filter(row => row.missing.length);
  const shown = all.filter(row => filter === 'all' || (filter === 'pending' ? row.missing.length : row.kind === filter));
  return <div className="space-y-5">
    <section className="newgears-major-panel rounded-[26px] border border-sky-400/20 bg-gradient-to-br from-[#112339] to-[#151925] p-5 sm:p-7">
      <p className="flex items-center gap-2 text-xs font-semibold text-sky-200"><Camera size={16} /> Oficina de engenharia · evidências reais</p>
      <h2 className="mt-3 text-2xl sm:text-3xl font-black text-white">Histórico de robôs e garras</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">Uma foto agora vale mais que uma reconstrução no dia do torneio. Escolha um nome para a solução, identifique sua versão, registre o teste e tire uma foto do equipamento real antes de desmontá-lo. Não recrie evidências como se fossem antigas.</p>
      <div className="mt-5 grid gap-2 sm:grid-cols-3">{['Nome + versão','Mudança + resultado','Foto real do equipamento'].map((text,i) => <div key={text} className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-200"><span className="mr-2 font-black text-sky-300">{i+1}</span>{text}</div>)}</div>
      <div className="mt-5 flex flex-wrap gap-3">
        <CompetitionVersionPanel key={seasonId} {...{seasonId,db,user,preview}} events={versionEvents} robots={isAdmin?robotVersions:[]} attachments={isAdmin?attachments:[]} canManage={isAdmin} eventsReady={preview||versionEventsReady} sourcesReady={preview||versionSourcesReady} onSave={onSaveVersion}/>
    {isAdmin ? <><button type="button" onClick={() => onOpenRobot?.()} className="ng-button min-h-11 flex items-center gap-2"><GitBranch size={16} /> Nova versão de robô</button><button type="button" onClick={() => onOpenAttachment?.()} className="ng-button min-h-11 flex items-center gap-2"><Wrench size={16} /> Nova versão de garra</button></> : <button type="button" onClick={onOpenDiary} className="ng-button min-h-11 flex items-center gap-2"><ClipboardList size={16}/> Registrar no meu Diário</button>}
        {!isAdmin && onOpenTraining && <button type="button" onClick={onOpenTraining} className="ng-button min-h-11 flex items-center gap-2"><Camera size={16}/> Registrar foto na Central de treino</button>}
      </div>
    </section>
    {isAdmin ? <>
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Cobertura de evidências">
        {[['Registros na temporada', all.length], ['Completos', all.length - pending.length], ['Para completar', pending.length]].map(([name,value]) => <article key={name} className="rounded-2xl bg-[#151925] border border-white/10 p-4"><p className="text-xs font-semibold text-slate-300">{name}</p><p className="mt-2 text-3xl font-black text-white">{value}</p></article>)}
      </section>
      <section className="rounded-[26px] border border-white/10 p-4 sm:p-6 bg-[#151925]">
        <h3 className="text-lg font-bold text-white">Linha do tempo da temporada</h3>
        <p className="mt-2 text-xs text-slate-300">Para mudanças reais, crie uma nova versão. Edite somente para complementar a evidência de uma versão existente.</p>
        <div className="my-4 flex flex-wrap gap-2" aria-label="Filtrar registros">{[['all','Todos'],['pending','Pendências'],['robot','Robôs'],['attachment','Garras']].map(([id,label])=><button key={id} type="button" aria-pressed={id===filter} onClick={()=>setFilter(id)} className={`min-h-11 rounded-xl border px-4 text-sm font-semibold ${id===filter ? 'border-sky-400/50 bg-sky-400/20 text-sky-100' : 'border-white/10 text-slate-300'}`}>{label}</button>)}</div>
        {!shown.length && <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-300">{filter==='pending' ? 'Nenhuma pendência registrada neste filtro.' : 'Nenhum registro nesta seleção da temporada.'}</p>}
        <div className="space-y-3">{shown.map(item => <article key={item.kind+':'+item.id} className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-3 sm:grid-cols-[96px,minmax(0,1fr),auto] sm:items-start">
          {(!item.missing.includes('foto')) ? <img src={item.image} alt={`Foto de ${item.name || item.version}`} className="max-h-36 h-24 w-24 rounded-xl object-cover" loading="lazy" /> : <div className="flex h-24 w-24 flex-col items-center justify-center rounded-xl border border-dashed border-amber-400/30 text-amber-200"><Camera size={22}/><span className="mt-1 text-xs">Sem foto</span></div>}
          <div className="min-w-0 break-words"><p className="text-xs text-slate-400">{item.kind==='robot' ? 'Robô' : 'Garra'} · {item.date || 'sem data'} · {item.version || 'sem versão'}</p><h4 className="mt-1 text-lg font-bold text-white">{item.name || 'Sem nome'}</h4><p className="mt-1 text-sm text-slate-300 whitespace-pre-wrap">{item.changes}</p>{item.testResult && <p className="mt-2 text-sm text-slate-200 whitespace-pre-wrap"><strong>Teste:</strong> {item.testResult}</p>}
          {(preview||versionEventsReady&&versionSourcesReady)&&officialVersion?.action==='freeze'&&<p className="mt-2 text-sm"><span className={'ng-badge'+(versionReferenceWarning(item,officialVersion,item.kind)==='Versão oficial'?'':' ng-badge--warning')}>{versionReferenceWarning(item,officialVersion,item.kind)}</span></p>}
          {item.missing.length ? <p className="mt-2 flex gap-2 text-sm text-amber-200"><AlertCircle size={15} className="shrink-0 mt-0.5"/> Falta: {item.missing.join(', ')}.</p> : <p className="mt-2 flex items-center gap-2 text-xs text-emerald-200"><CheckCircle2 size={15}/> Registro completo</p>}</div>
          <button type="button" className="ng-button min-h-11" onClick={() => (item.kind==='robot' ? onOpenRobotEdit : onOpenAttachmentEdit)?.(item)}>{item.missing.length ? 'Completar registro' : 'Revisar registro'}</button>
        </article>)}</div>
      </section>
    </> : <section className="rounded-2xl border border-white/10 bg-[#151925] p-5"><h3 className="text-lg font-bold text-white">Seu registro ajuda a equipe</h3><p className="mt-2 text-sm text-slate-300">No Diário, anote o nome e a versão do robô ou garra, o que mudou, como foi testado e o resultado. Na Central de treino, anexe a foto real do equipamento ao seu registro privado do treino. O técnico poderá revisá-la e completar o histórico da oficina. Sem fotos de rostos ou informações pessoais.</p></section>}
  </div>;
}
