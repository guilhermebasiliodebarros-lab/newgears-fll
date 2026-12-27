import {useEffect,useState} from 'react';
import {guardianCapabilityStore} from '../services/guardianCapability';
import {familyLink} from '../utils/guardianCapability';
import {portalTime} from './GuardianSummary';
import {InterfaceButton} from './InterfacePrimitives';
export default function GuardianCapabilityCoach({db,user,portal,demo=false,store=guardianCapabilityStore}){
 const [access,setAccess]=useState(null),[credentials,setCredentials]=useState(null),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const opts={db,user,id:portal.id};
 async function load(){setReady(false);try{setAccess(await store.load(opts));setReady(true);}catch{setStatus('Consulta ainda não disponível. Confira permissões e conexão.');}}
 useEffect(()=>{setCredentials(null);if(!demo)load();},[db,user,portal.id,store,demo]);
 const run=async(action)=>{setBusy(true);setStatus('');try{await action();await load();}catch{setStatus('Não foi possível concluir. Confira se o resumo está publicado, com nome de referência curto e link ativo.');}finally{setBusy(false);}};
 const expired=access?.expiresAt?.toMillis?.()<=Date.now();
 const usable=access?.active&&!expired&&portal.active;
 return <section className="guardian-coach__link"><h3>Consulta familiar sem conta</h3>
 <p>Um link individual e um código de 8 caracteres separados. Não exige cadastro. Quem tiver ambos poderá consultar o resumo; envie por canais distintos, nunca em grupos. O acesso expira 29 dias após a emissão ou atualização explícita e pode ser revogado. A gestão mantém o login por e-mail autorizado.</p>
 <p>Revise o resumo publicado antes de liberar ou atualizar. Use somente primeiro nome ou apelido, contagens e feedback apropriado; sem sobrenome, telefone, e-mail, fotos, ocorrências ou detalhes de terceiros. O link não mostra os registros internos.</p>
 {demo?<p>Na prévia, esta opção é apenas ilustrativa; não cria links reais.</p>:<>
 <p role="status">{access?usable?'Consulta ativa até '+portalTime(access.expiresAt)+'.':expired?'Consulta expirada. Atualize o resumo para renovar o mesmo link ou gere outro.':'Consulta indisponível ou revogada.':'Nenhuma consulta familiar ativa.'}</p>
 <div className="guardian-portal__actions">
 <InterfaceButton disabled={!ready||busy||!portal.active} onClick={()=>{if(window.confirm('Confirma que o resumo publicado foi revisado para acesso familiar sem conta e que o link e o código devem ser mantidos separados? Gerar outro invalida o anterior.'))run(async()=>{setCredentials(await store.issue({...opts,expectedRevision:portal.summary.revision}));setStatus('Consulta criada. Copie os dois dados agora; eles não serão armazenados.');});}}>{access?'Gerar novo link e código':'Gerar link e código'}</InterfaceButton>
 <InterfaceButton disabled={!ready||busy||!access?.active||!portal.active} onClick={()=>{if(window.confirm('Atualizar a consulta familiar com o resumo publicado e já revisado, renovando o acesso por 29 dias?'))run(async()=>{await store.update({...opts,digest:access.digest,expectedRevision:portal.summary.revision});setStatus('Consulta atualizada e renovada por 29 dias; o link continua o mesmo.');});}}>Atualizar e renovar consulta</InterfaceButton>
 <InterfaceButton disabled={!ready||busy||!access?.active} onClick={()=>{if(window.confirm('Revogar a consulta sem conta para todos que possuem o link e código?'))run(async()=>{await store.revoke({...opts,digest:access.digest});setCredentials(null);setStatus('Consulta revogada.');});}}>Revogar consulta</InterfaceButton>
 </div>
 {credentials&&<div><p>Copie separadamente. Depois de sair desta tela, gere um novo par caso precise substituí-lo.</p><label>Link familiar<input readOnly value={familyLink(credentials.secret,location.origin)} onFocus={e=>e.target.select()}/></label><InterfaceButton onClick={()=>navigator.clipboard.writeText(familyLink(credentials.secret,location.origin)).then(()=>setStatus("Link copiado. Envie separadamente do código.")).catch(()=>setStatus("Selecione e copie o link manualmente."))}>Copiar link familiar</InterfaceButton><label>Código separado<input readOnly value={credentials.code} onFocus={e=>e.target.select()}/></label><InterfaceButton onClick={()=>navigator.clipboard.writeText(credentials.code).then(()=>setStatus("Código copiado. Envie separadamente do link.")).catch(()=>setStatus("Selecione e copie o código manualmente."))}>Copiar código</InterfaceButton></div>}
 {status&&<p role="status">{status}</p>}{!ready&&!busy&&<InterfaceButton onClick={load}>Tentar novamente</InterfaceButton>}
 </>}
 </section>;
}
