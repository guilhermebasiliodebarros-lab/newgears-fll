import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, runTransaction, where } from 'firebase/firestore';
import { handleManagementRequest } from '../../server/management/api.js';
import { isManagementId,memberConductView } from '../utils/seasonManagement.js';
import { resolveSecuritySession } from '../utils/securitySession.js';

const firebaseStore = { collection, doc, getDocFromServer, getDocsFromServer, limit, query, runTransaction, where };

function value(snap) { return snap.exists() ? { ...snap.data(), id: snap.id } : null; }
function cleanRecord(record) {
  return Object.fromEntries(Object.entries(record).filter(([key, v]) => key !== 'id' && !key.startsWith('_') && v !== undefined));
}

// These operations run with the signed-in technician's ordinary Firebase token.
// Firestore, not this JavaScript or localStorage, is the authorization boundary.
// Never allow the browser to write email delivery jobs or other server-only data.
export function keylessCoachStore(db, season, store = firebaseStore, { studentStage=false, responseId='' }={}) {
  if (!isManagementId(season)) throw new Error('Temporada inválida.');
  const root = 'seasonManagement/' + season;
  const memberPath = p => p.startsWith(root+'/members/') && /^[\w-]+$/.test(p.slice((root+'/members/').length));
  const viewPath = p => p.replace(root+'/members/',root+'/studentConduct/');
  const responsePath = p => viewPath(p)+'/responses/'+responseId;
  function withResponse(record,id,response){
    if(!record || typeof response?.text!=='string')return record;
    const {text,by,byId,at}=response;
    return {...record,occurrences:record.occurrences.map(item=>item.id===id?{...item,response:{text,by,byId,at}}:item)};
  }
  const isDoc = p => p === root || p === 'settings/workspace_season' || p === 'teamSeasons/' + season
    || /^students\/[\w-]+$/.test(p)
    || (p.startsWith(root + '/') && /^(members\/[\w-]+|days\/[\w-]+|trainingAssessments\/[\w-]+(\/photos\/(first|second|result))?)$/.test(p.slice(root.length + 1)));
  const isCollection = p => p === 'students' || [root+'/members', root+'/days', root+'/trainingAssessments', 'xpRecords'].includes(p);
  const checkDoc = path => { if(!isDoc(path)) throw new Error('Consulta privada indisponível.'); return store.doc(db,path); };
  const readList = async (path, filters=[]) => {
    if(!isCollection(path)) throw new Error('Consulta privada indisponível.');
    const result = await store.getDocsFromServer(store.query(store.collection(db,path),...filters,store.limit(501)));
    if(result.docs.length>500) throw new Error('Reduza o período consultado.');
    return result.docs.map(value);
  };
  return {
    get: async path => {
      let record=value(await store.getDocFromServer(checkDoc(path)));
      if(studentStage&&memberPath(path)&&record){
        const rows=await store.getDocsFromServer(store.collection(db,viewPath(path),'responses'));
        for(const response of rows.docs)record=withResponse(record,response.id,response.data());
      }
      return record;
    },
    list: path => readList(path),
    assessments: (path, from, through) => {
      if(path!==root) throw new Error('Temporada inválida.');
      return readList(root+'/trainingAssessments',[store.where('date','>=',from),store.where('date','<=',through)]);
    },
    byDay: (path, day) => {
      if(path!==root) throw new Error('Temporada inválida.');
      return readList(root+'/days',[store.where('date','==',day)]);
    },
    xpHistory: (studentId, requestedSeason) => {
      if(requestedSeason!==season) throw new Error('Temporada inválida.');
      return readList('xpRecords',[store.where('studentId','==',studentId),store.where('seasonId','==',season)]);
    },
    async transaction(work) {
      return store.runTransaction(db, async transaction => {
        const writes=[];
        const tx = {
          get: async path => {
            let record=value(await transaction.get(checkDoc(path)));
            if(studentStage&&memberPath(path)&&record&&isManagementId(responseId)){
              const response=await transaction.get(store.doc(db,responsePath(path)));
              record=withResponse(record,responseId,response.data());
            }
            return record;
          },
          set(path, record, merge=false) {
            if(!isDoc(path)||path==='teamSeasons/'+season||path.endsWith('/photos/first')||path.endsWith('/photos/second')||path.endsWith('/photos/result')) throw new Error('Alteração privada indisponível.');
            writes.push({ref: checkDoc(path),data:cleanRecord(record),merge});
            if(studentStage&&memberPath(path)){
              const view=JSON.parse(JSON.stringify(memberConductView(record,false)));
              view.pendingIds=view.occurrences.filter(item=>item.status==='pending').map(item=>item.id);
              writes.push({ref:store.doc(db,viewPath(path)),data:view,merge:false});
            }
          },
        };
        // Preserve the existing API's transactional contract: all reads before writes.
        const result=await work(tx);
        for(const {ref,data,merge} of writes) {
          if(merge) transaction.update(ref,data);
          else transaction.set(ref,data);
        }
        return result;
      });
    },
  };
}

export function createKeylessCoachManagement({ db, getAccount, seasonId, store = firebaseStore, now, gmail }){
  const authenticate=async()=>{
    const account=getAccount();
    if(!account?.uid||!isManagementId(account.uid)) throw new Error('Entre pelo acesso autenticado da equipe.');
    const get=path=>store.getDocFromServer(store.doc(db,path));
    const [verified,original]=await Promise.all([get('securityVerifiedMembers/'+account.uid),get('weeklyReportMembers/'+account.uid)]);
    const user=resolveSecuritySession(account,verified.data(),original.data());
    if(user.role!=='admin'||user.studentId) throw new Error('Apenas o técnico responsável pode acessar esta gestão.');
    return user;
  };

  let availability, checkedAt=0;
  async function mailStatus(){
    if(!gmail)return {configured:false};
    if(availability&&Date.now()-checkedAt<30000)return availability;
    try{ availability=await gmail({action:'status'}); }
    catch(error){ availability={configured:false,error:error?.message||'Não foi possível verificar o Gmail.'}; }
    checkedAt=Date.now();return availability;
  }
  async function call(target, input){
    // Validate the real session again on every operation, before touching private records.
    const user=await authenticate();
    const cycle=(await store.getDocFromServer(store.doc(db,'settings/workspace_season'))).data();
    const firestore=keylessCoachStore(db,seasonId,store,{
      studentStage:cycle?.studentProjectionVersion===1&&cycle.activeSeasonId===seasonId,
      responseId:['confirm','void'].includes(input?.action)?input.id:''
    });
    if(target.section==='gmail-status'){
      checkedAt=0;return mailStatus();
    }
    if(input?.action==='gmail-test'){
      if(!gmail||(await mailStatus()).configured!==true)throw new Error('O Gmail ainda não está configurado.');
      return gmail({action:'test',requestId:input.requestId,...(input.testRecipient?{testRecipient:input.testRecipient}:{})});
    }
    if(input?.action==='mail'||target.section==='mail') {
      if(!gmail||(await mailStatus()).configured!==true) {
        if(input) throw new Error('O envio de e-mail ainda não foi configurado. O registro permanece salvo.');
        return {mail:{status:'unconfigured'}};
      }
      return {mail:await gmail({action:input?'dispatch':'receipt',season:seasonId,studentId:(input||target).studentId,occurrenceId:(input||target).id})};
    }
    let mailAvailable=false;
    if(target.section==='directory'||input?.action==='save-contacts'||input?.action==='reserve'){
      mailAvailable=(await mailStatus()).configured===true;
    }
    const url='https://newgears.invalid/api/team-management?'+new URLSearchParams({...target,season:seasonId});
    const request=new Request(url,input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:{});
    // The shared domain handler validates exactly the same forms and seasonal
    // boundaries as the backend, but receives only a scoped Firebase store.
    // No network request is made to this synthetic URL.
    const response=await handleManagementRequest(request,{TEAM_MANAGEMENT_ENABLED:'true',TEAM_XP_COACH_UID:user.uid},{
      authenticate:async()=>user,store:firestore,now:now?.()||new Date(),mailAvailable,
      fetch:async()=>{throw new Error('Envio externo desativado para este acesso.');},
    });
    const body=await response.json();
    if(!response.ok) throw new Error(body.error||'Não foi possível concluir a operação.');
    if(input?.action==='confirm'&&body.mail?.status==='unconfigured'&&gmail){
      try{ if((await mailStatus()).configured===true) body.mail=await gmail({action:'dispatch',season:seasonId,studentId:input.studentId,occurrenceId:input.id}); }
      catch{body.mail={status:'uncertain'};} // The occurrence is already saved. Never roll it back.
    }
    return body;
  }
  return {read:target=>call(target),write:input=>call({},input)};
}
