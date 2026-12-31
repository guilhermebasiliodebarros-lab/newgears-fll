import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import GuardianCapabilityCoach from '../../src/components/GuardianCapabilityCoach';
const user={uid:'coach-fake',type:'admin'};
const expired={toMillis:()=>Date.now()+86400000};
let resolveOld;
const oldResult=new Promise(resolve=>{resolveOld=()=>resolve({secret:'a'.repeat(64),digest:'c'.repeat(64),active:true,expiresAt:expired});});
let calls=0,revoked=false;
const store={
 load:async()=>{if(++calls===1)return oldResult;return {secret:'b'.repeat(64),digest:'d'.repeat(64),active:!revoked,expiresAt:expired};},
 revoke:async()=>{revoked=true;},
};
export function Fixture(){
 const [revision,setRevision]=useState(1);
 return <main><button onClick={()=>setRevision(2)}>Mudar revisão</button><button onClick={resolveOld}>Resolver consulta antiga</button>
 <GuardianCapabilityCoach user={user} portal={{id:'fake-portal',active:true,summary:{revision}}} store={store}/></main>;
}
createRoot(document.getElementById('root')).render(<Fixture/>);
