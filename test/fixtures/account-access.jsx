import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import '../../src/index.css';
import '../../src/components/WorkspaceDesign.css';
import AccountAccessSettings from '../../src/components/AccountAccessSettings';
import {DialogSurface} from '../../src/components/InterfacePrimitives';
import WorkspaceSidebar from '../../src/components/WorkspaceSidebar';
import {useVisualTheme} from '../../src/hooks/useVisualTheme';
const account={uid:'fake-account',email:'fake@example.invalid',emailVerified:true,providerData:[{providerId:'google.com'},{providerId:'password'}]};
const auth={currentUser:account};
let recent=false;
const api={
 read:async()=>({username:'fake.gui',hasPassword:true,hasGoogle:true}),
 confirm:async()=>{recent=true;},
 configure:async({password,confirmPassword,mode})=>{
  if(mode==='configure'&&password!==confirmPassword)throw Error('As duas senhas precisam ser iguais.');
  if(!recent&&mode==='configure')return {status:'reauth-required'};
  if(mode==='test'&&password!=='fixture-password')throw Error('Senha fictícia rejeitada.');
  return {status:'verified',username:'fake.gui',changed:mode==='configure'};
 },
};
function Fixture(){
 const [open,setOpen]=useState(false),[drawer,setDrawer]=useState(false);const [theme,toggleTheme]=useVisualTheme();
 return <><WorkspaceSidebar tabs={[]} activeId="" open={drawer} onClose={()=>setDrawer(false)} onNavigate={()=>{}} profile={{name:'Técnico fictício',role:'Técnico',subtitle:'Fixture'}} brand={'NG'} avatar={<span>NG</span>} onProfile={()=>{}} onLogout={()=>{}} onAccountAccess={()=>setOpen(true)}/>
 <div className="newgears-workspace-page" data-workspace-page><button onClick={()=>setDrawer(true)}>Abrir menu</button><button onClick={toggleTheme}>Alternar tema</button><span>Painel fictício ativo</span></div>
 {open&&<DialogSurface onClose={()=>setOpen(false)} closeButton className="max-w-md"><AccountAccessSettings auth={auth} account={account} api={api}/></DialogSurface>}</>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
