import {useEffect,useRef,useState,useCallback} from 'react';
import {Copy,Link2,LockKeyhole} from 'lucide-react';
import {guardianCapabilityStore} from '../services/guardianCapability';
import {familyLink} from '../utils/guardianCapability';
import {portalTime} from './GuardianSummary';
import {InterfaceButton} from './InterfacePrimitives';
export default function GuardianCapabilityCoach({db,user,portal,demo=false,store=guardianCapabilityStore}){
 const [access,setAccess]=useState(null),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 const opts={db,user,id:portal.id};
 const generation=useRef(0);
 const load=useCallback(async()=>{
   const request=++generation.current;
   setReady(false);setAccess(null);
   try{
     const next=await store.load({db,user,id:portal.id});
     if(request===generation.current){setAccess(next);setReady(true);}
   }catch{if(request===generation.current)setStatus('Consulta ainda não disponível. Confira permissões e conexão.');}
 },[db,user,portal.id,store]);
 useEffect(()=>{
   if(!demo)void load();
   return()=>{generation.current++;};
 },[load,portal.summary.revision,portal.active,demo]);
 const run=async(action)=>{setBusy(true);setStatus('');try{await action();await load();}catch(reason){setStatus(reason?.message||'Não foi possível concluir. Confira o resumo e o acesso.');}finally{setBusy(false);}};
 const legacy=Boolean(access&&!access.secret),expired=Boolean(access?.expiresAt&&access.expiresAt.toMillis?.()<=Date.now());
 const usable=access?.active&&!expired&&portal.active;
 const href=usable&&!busy&&access.secret?familyLink(access.secret,location.origin):'';
 return <section className="guardian-coach__link" aria-label="Link individual da família">
 <h3><Link2 size={20}/>Link individual da temporada</h3>
 <p>Sem senha nem cadastro. O mesmo endereço funciona enquanto o integrante estiver ativo na temporada. Ao publicar um resumo revisado, o painel familiar recebe as novas informações automaticamente.</p>
 <p><LockKeyhole size={15}/> Este link permite consultar somente o resumo deste aluno. Envie em mensagem privada ao responsável; não publique em grupos. Você pode revogar ou trocar o endereço se necessário. Motivos disciplinares, fotos e registros internos permanecem privados.</p>
 {demo?<div><p>Na prévia, o endereço é um exemplo fictício, sem criar links de alunos reais.</p><a className="ng-button" href="/previa-2027/?familia=demo" target="_blank" rel="noopener noreferrer">Abrir exemplo do link familiar</a></div>:<>
 <p role="status" className="ng-status-note">{access?usable?(legacy?'Link antigo válido até '+portalTime(access.expiresAt)+'. Publique ou sincronize para manter até o fim da temporada.':'Link ativo enquanto a temporada e o aluno estiverem ativos. Não precisa renovar; cada publicação atualiza a janela de segurança de um ano.'):expired?'Link expirado por segurança. Publique ou sincronize o resumo para renovar o mesmo endereço na temporada ativa.':'Link revogado ou portal desativado.':'Nenhum link individual ativo.'}</p>
 {href&&<div className="guardian-coach__link"><label>Link da família<input readOnly value={href} onFocus={e=>e.target.select()}/></label><div className="guardian-portal__actions"><InterfaceButton variant="primary" onClick={()=>navigator.clipboard.writeText(href).then(()=>setStatus('Link da temporada copiado. Envie apenas ao responsável autorizado.')).catch(()=>setStatus('Selecione e copie o link manualmente.'))}><Copy size={16}/>Copiar link individual</InterfaceButton><a className="ng-button" href={href} target="_blank" rel="noopener noreferrer">Abrir visualização da família</a></div></div>}
 {usable&&!href&&!busy&&<p>Este é um endereço antigo que não pode ser copiado novamente. Se você ainda tem o link original, ele continuará funcionando; só substitua se for necessário.</p>}
 <div className="guardian-portal__actions">
 <InterfaceButton disabled={!ready||busy||!portal.active} variant={access?.active?'secondary':'primary'} onClick={()=>{if(window.confirm(access?.active?'Substituir o link deste aluno? O link antigo deixará de funcionar.':'Gerar um link individual da temporada para a família? Confirme que o resumo foi revisado e será enviado de forma reservada.'))run(async()=>{await store.issue({...opts,expectedRevision:portal.summary.revision,replaceExisting:Boolean(access?.active)});setStatus('Link da temporada criado. Você pode copiá-lo novamente sempre que precisar.');});}}>{access?.active?'Substituir link (invalida o antigo)':'Gerar link individual'}</InterfaceButton>
 {(legacy||expired)&&access?.active&&<InterfaceButton disabled={!ready||busy||!portal.active} onClick={()=>{if(window.confirm('Manter o mesmo link até o fim da temporada e compartilhar o resumo já revisado?'))run(async()=>{await store.update({...opts,digest:access.digest,expectedRevision:portal.summary.revision});setStatus('Mesmo link atualizado para a temporada.');});}}>Manter link até o fim da temporada</InterfaceButton>}
 <InterfaceButton disabled={!ready||busy||!access?.active} onClick={()=>{if(window.confirm('Revogar o acesso familiar para todos que possuem o link?'))run(async()=>{await store.revoke({...opts,digest:access.digest});setStatus('Link revogado.');});}}>Revogar link</InterfaceButton>
 </div>
 {status&&<p role="status">{status}</p>}{!ready&&!busy&&<InterfaceButton onClick={load}>Tentar novamente</InterfaceButton>}
 </>}
 </section>;
}
