import { Camera, CheckCircle } from 'lucide-react';
import AttachmentRoundPicker from './AttachmentRoundPicker';
import { evidencePhoto } from '../utils/engineeringEvidence';

const inputClass = 'mt-1 w-full bg-black/50 border border-white/20 rounded-lg p-3 text-white focus:border-blue-500 outline-none';
const labelClass = 'block text-xs text-gray-300 font-semibold';

export default function EngineeringVersionFields({ record, kind, today, rounds=[], managementActive, selectedFile, onFileSelect, officialVersion, officialVersionReady=false }) {
  const robot = kind === 'robot';
  return <div className="space-y-4 mb-6">
    {officialVersion?.action==='freeze'&&<p className="rounded-xl border border-amber-400/40 bg-amber-400/5 p-3 text-sm text-amber-100" role="note"><strong>{officialVersionReady?'Configuração oficial congelada.':'Último registro conhecido: configuração congelada (confirmação pendente).'}</strong> Esta alteração não substitui a versão oficial. Registre a mudança como nova versão, preserve o histórico e confirme a configuração após reabrir no painel da Oficina. Faça correções necessárias de segurança sem esperar pelo sistema.</p>}
    <p className="rounded-xl border border-sky-400/20 bg-sky-400/5 p-3 text-sm text-sky-100">Se a solução mudou, crie uma nova versão com o mesmo nome. Identifique a peça real antes de fotografar. Registre o teste de hoje; se ele ainda não ocorreu, deixe uma pendência para retomar.</p>
    <label className={labelClass}>Nome {robot ? 'do robô' : 'da garra'} <input name="name" defaultValue={record?.name || ''} required maxLength={100} className={inputClass} placeholder={robot ? 'Ex.: Atlas' : 'Ex.: Garra Colibri'} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={labelClass}>Versão <input name="version" defaultValue={record?.version || (record ? '' : 'V1')} required maxLength={40} className={inputClass} placeholder="Ex.: V2" /></label>
      <label className={labelClass}>Data <input type="date" name="date" defaultValue={record?.date || today} required className={inputClass} /></label>
    </div>
    {!robot && (!managementActive || rounds.length > 0) && <AttachmentRoundPicker rounds={rounds} attachment={record} optional={managementActive} />}
    <label className={labelClass}>O que mudou e por quê? <textarea name="changes" defaultValue={record?.changes || ''} required maxLength={1200} rows={3} className={inputClass} placeholder="Ex.: trocamos o encaixe para evitar folga; esta garra coleta duas peças." /></label>
    <label className={labelClass}>Resultado do teste <textarea name="testResult" defaultValue={record?.testResult || ''} maxLength={1000} rows={3} className={inputClass} placeholder="Ex.: 4 de 5 tentativas funcionaram; ainda precisamos acertar o alinhamento." /></label>
    <div className="rounded-xl border border-white/10 p-3">
      <label className={labelClass}><span className="flex items-center gap-2"><Camera size={15}/> Foto real {robot ? 'do robô' : 'da garra'}</span><input type="file" accept="image/jpeg,image/png,image/webp" name="evidencePhotoFile" onChange={onFileSelect} className="mt-2 max-w-full text-xs text-gray-300 file:mr-2 file:rounded-lg file:border-0 file:bg-sky-400/15 file:px-2 file:py-3 file:text-sky-100" /></label>
      <p className="mt-2 text-xs text-gray-300">JPG, PNG ou WebP, até 10 MB. Fotografe a solução sem rostos ou dados pessoais. A imagem fica no registro privado da equipe.</p>
      {(selectedFile || evidencePhoto(record?.image)) && <p className="mt-2 break-all flex gap-2 text-xs text-emerald-200"><CheckCircle size={14}/> {selectedFile ? selectedFile.name : 'Foto já registrada'}</p>}
    </div>
    <label className="flex gap-3 items-start rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-100"><input className="mt-1" type="checkbox" name="deferEvidence" value="yes" /> Preciso registrar o resultado ou tirar a foto depois. Manter como pendência.</label>
  </div>;
}
