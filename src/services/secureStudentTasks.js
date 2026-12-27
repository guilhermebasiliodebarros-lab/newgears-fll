import { collection, onSnapshot, query, where } from 'firebase/firestore';

// Every query is independently enforceable by Firestore security rules.
// Never load the entire team task collection into the student's browser.
const defaultStore={collection,onSnapshot,query,where};
export function studentTaskQueries({db,seasonId,user,store=defaultStore}) {
  if(user?.type!=='student'||!user.uid||!user.studentId||!user.name||!seasonId) throw Error('Identidade ou temporada não confirmada.');
  const source=store.collection(db,'tasks');
  const scope=store.where('seasonId','==',seasonId);
  return [
    store.query(source,scope,store.where('createdById','==',user.uid)),
    store.query(source,scope,store.where('assigneeId','==',user.studentId)),
    store.query(source,scope,store.where('participants','array-contains',{id:user.studentId,name:user.name})),
  ];
}
export function subscribeStudentTasks({db,seasonId,user,onData,onError,store=defaultStore}) {
  const records=new Map(); let disposed=false,failed=false;
  const stop=studentTaskQueries({db,seasonId,user,store}).map((source,index)=>store.onSnapshot(source,snapshot=>{
    if(disposed||failed)return;
    records.set(index,snapshot.docs.map(item=>({...item.data(),id:item.id})));
    if(records.size===3)onData([...new Map([...records.values()].flat().map(item=>[item.id,item])).values()]);
  },error=>{if(!disposed&&!failed){failed=true;onData([]);onError(error);}}));
  return ()=>{disposed=true;stop.forEach(fn=>fn());};
}
