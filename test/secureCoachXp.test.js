import assert from 'node:assert/strict';
import { readSecureCoachXp } from '../src/services/secureCoachXp.js';

export async function runSecureCoachXpTests() {
  const account = { uid:'coach', email:'coach@example.test', emailVerified:true };
  const member = { email:account.email, name:'Técnico de teste', active:true, role:'admin', studentId:'' };
  const db={};
  const records = {
    'securityVerifiedMembers/coach': member,
    'weeklyReportMembers/coach': member,
    'settings/workspace_season': { activeSeasonId:'fake',managementProfile:{version:1,seasonId:'fake',startDate:'',startDatePending:true} },
    'students/a': { name:'Ana falsa',xp:100,status:'active',privateGrade:9 },
    'students/b': { name:'Beto falso',xp:100,status:'active',secret:'not output' },
    'students/c': { name:'Inativo',xp:500,status:'inactive' },
    'xpRecords/one':{studentId:'a',seasonId:'fake',amount:20,source:'manual',reason:'teste',createdAt:'2027-02-10'},
    'xpRecords/old':{studentId:'a',seasonId:'old',amount:300,source:'manual',createdAt:'2026-02-10'},
    'xpRecords/other':{studentId:'b',seasonId:'fake',amount:30,source:'manual',createdAt:'2027-02-10'},
  };
  const calls=[];
  const snap=(path)=>({id:path.split('/').at(-1),data:()=>records[path]});
  const store={
    doc:(_,path)=>path,collection:(_,path)=>({path,filters:[]}),where:(field,op,value)=>({field,value}),
    query:(ref,...filters)=>({...ref,filters}),
    async getDocFromServer(path){calls.push(path);return snap(path)},
    async getDocsFromServer(ref){calls.push(ref.path);return {docs:Object.keys(records).filter(path=>path.startsWith(ref.path+'/')&&ref.filters.every(f=>records[path][f.field]===f.value)).map(snap)}},
  };
  const read = patch=>readSecureCoachXp({db,account,seasonId:'fake',store,...patch});
  let result=await read();
  assert.deepEqual(result.ranking.map(({id,place})=>({id,place})),[{id:'a',place:1},{id:'b',place:1}]);
  assert.equal(result.xp,100);assert.deepEqual(result.records.map(v=>v.id),['one']);
  assert.doesNotMatch(JSON.stringify(result), /privateGrade|not output/);
  await assert.rejects(read({selectedId:'c'}),/integrante/);
  await assert.rejects(read({seasonId:'old'}),/temporada atual/);
  await assert.rejects(read({account:{...account,emailVerified:false}}),/não está autorizada/);
  records['securityVerifiedMembers/coach']={...member,role:'student',studentId:'a'};
  records['weeklyReportMembers/coach']={...member,role:'student',studentId:'a'};
  calls.length=0;
  await assert.rejects(read(),/classificação é privada/);
  assert.equal(calls.includes('students'),false);
}
