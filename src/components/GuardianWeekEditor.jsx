import {useState,useMemo} from 'react';
import {CalendarDays,RefreshCw} from 'lucide-react';
import {InterfaceButton} from './InterfacePrimitives';
import {addCalendarDays,showDay} from '../utils/seasonManagement';
import {doc,getDocFromServer} from 'firebase/firestore';
import {mondayOf,assessmentKey,trainingTime} from '../utils/trainingAssessment';
import {guardianSourceCounts} from '../utils/guardianPortal';
import {blankGuardianWeek,decodeGuardianWeek,encodeGuardianWeek,FAMILY_CONDUCT,FAMILY_WEEK_DAYS,isPublishableWeek,replaceGuardianWeek,suggestGuardianWeek,weekMetrics,guardianWeekList,serializeGuardianWeeks} from '../utils/guardianWeekly';
import {managementClient} from '../services/seasonManagement';

const weekdays=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
export default function GuardianWeekEditor({db,student,seasonId,today,startDate,tasks,tasksReady,sessions,attendanceReady,demo,readDemo,draft,setDraft,onNotice,busy}){
 const [week,setWeek]=useState(()=>mondayOf(today));
 const [row,setRow]=useState(()=>blankGuardianWeek(mondayOf(today)));
 const [working,setWorking]=useState(false),[notice,setNotice]=useState('');
 const history=useMemo(()=>guardianWeekList(draft.weeks).map(decodeGuardianWeek),[draft.weeks]);
 const latest=mondayOf(today),previous=addCalendarDays(latest,-7);
 const valid=isPublishableWeek(week,today,startDate)&&(Boolean(startDate)||demo===true);
 const change=(key,value)=>setRow(old=>({...old,[key]:value}));
 function choose(next){
  setWeek(next);setRow(history.find(item=>item.week===next)||blankGuardianWeek(next));setNotice('');
 }
 async function fill(){
  if(!valid)return;
  setWorking(true);setNotice('');
  try{
   const client=demo?readDemo:managementClient(seasonId,{coachXpDb:db});
   const weekEnd=addCalendarDays(week,6),through=weekEnd<today?weekEnd:today;
   const dates=Array.from({length:7},(_,i)=>addCalendarDays(week,i)).filter(day=>day<=through&&(!startDate||day>=startDate));
   // Read only this student's assessment documents; no photos, no classmates.
   const training=demo
    ? (readDemo?.readWeek?readDemo.readWeek({studentId:student.id,week,through}):Promise.reject(Error('Fonte fictícia indisponível')))
    : Promise.all(dates.map(day=>getDocFromServer(doc(db,'seasonManagement',seasonId,'trainingAssessments',assessmentKey(day,student.id))))).then(rows=>rows.filter(snap=>snap.exists()).map(snap=>snap.data()));
   const conductRead=client?client.read({section:'conduct',studentId:student.id}):Promise.reject(Error('Convivência indisponível'));
   const [assessment,conduct]=await Promise.allSettled([training,conductRead]);
   const assessmentsReady=assessment.status==='fulfilled'&&Array.isArray(assessment.value);
   const conductReady=conduct.status==='fulfilled'&&Array.isArray(conduct.value?.member?.occurrences);
   const suggested=suggestGuardianWeek({week,studentId:student.id,seasonId,sessions,attendanceReady,records:assessmentsReady?assessment.value:[],assessmentsReady,occurrences:conductReady?conduct.value.member.occurrences:[],conductReady,today,todaySubmissionClosed:demo?false:trainingTime(new Date())>='11:00'});
   const counts=guardianSourceCounts({student,seasonId,periodStart:week,periodEnd:through,tasks,tasksReady});
   setRow({...suggested,tasksDone:counts.tasksDone??null,tasksTotal:counts.tasksTotal??null});
   setNotice(assessmentsReady&&conductReady&&attendanceReady?'Registros sugeridos. Confira cada dia e a convivência antes de publicar.':'Há fontes ainda não confirmadas. Os campos indisponíveis ficam como não informados; confira manualmente.');
  }catch{setNotice('Não foi possível preparar a semana. Você pode conferir e preencher os registros manualmente.');}
  finally{setWorking(false);}
 }
 const include=()=>{
  try{
   if(!valid)throw Error('Selecione uma segunda-feira de uma semana da temporada já iniciada.');
   // Future days can never be marked as missed or completed in advance.
   if([...row.days].some((day,i)=>day!=='-'&&addCalendarDays(week,i)>today))throw Error('Os dias futuros precisam permanecer sem registro.');
   encodeGuardianWeek(row);
   const m=weekMetrics(row);
   setDraft(old=>({...old,weeks:replaceGuardianWeek(old.weeks,row),periodStart:week,periodEnd:addCalendarDays(week,6),tasksDone:row.tasksDone,tasksTotal:row.tasksTotal,attendancePresent:m.attended+m.absent?m.attended:null,attendanceTotal:m.attended+m.absent||null}));
   setNotice('Semana incluída na prévia. Publique o resumo; o link familiar ativo receberá a atualização automaticamente.');onNotice?.('Semana preparada. Ainda não foi publicada.');
  }catch(error){setNotice(error.message);}
 };
 const m=weekMetrics(row);
 return <fieldset className="guardian-week-editor">
  <legend><CalendarDays size={18}/> Histórico semanal da família</legend>
  <p>Prepare a semana atual ou revise uma semana anterior, de segunda a domingo. Você pode publicar diariamente; os dias futuros ficam sem registro. A média de avaliações é a proporção de apresentações validadas entre as revisadas; entregas aguardando avaliação não contam como erro. Faltas justificadas não prejudicam o aluno. Apenas o que você publicar ficará visível.</p>
  <div className="guardian-coach__fields">
   <label>Segunda-feira da semana<input type="date" value={week} max={latest} min={startDate?mondayOf(startDate):undefined} onChange={event=>choose(event.target.value)} disabled={busy||working}/></label>
   <label>Semanas já incluídas<select aria-label="Semanas já incluídas" value={history.some(item=>item.week===week)?week:''} onChange={event=>event.target.value&&choose(event.target.value)} disabled={working||busy}><option value="">Selecionar semana</option>{history.map(item=><option key={item.week} value={item.week}>{showDay(item.week)} a {showDay(addCalendarDays(item.week,6))}</option>)}</select></label>
  </div>
  <div className="guardian-portal__actions"><InterfaceButton onClick={()=>choose(latest)} disabled={busy||working}>Semana atual</InterfaceButton><InterfaceButton onClick={()=>choose(previous)} disabled={busy||working}>Última semana encerrada</InterfaceButton><InterfaceButton onClick={fill} disabled={!valid||busy||working}><RefreshCw size={15}/>{working?'Carregando registros…':'Sugerir dados da semana'}</InterfaceButton></div>
  {!valid&&<p className="ng-status-note">Selecione a segunda-feira de uma semana iniciada, dentro da temporada.</p>}
  <div className="guardian-coach__fields">
   {[['tasksDone','Tarefas concluídas na semana'],['tasksTotal','Tarefas acompanhadas na semana']].map(([key,label])=><label key={key}>{label}<input type="number" min="0" max="1000" value={row[key]??''} onChange={event=>change(key,event.target.value===''?null:Number(event.target.value))} disabled={busy||working}/></label>)}
  </div>
  <div className="guardian-week-editor__days">{weekdays.map((day,i)=><label key={day}>{day}{valid?' · '+showDay(addCalendarDays(week,i)):''}<select aria-label={'Registro de '+day} value={row.days[i]} disabled={working||busy||!valid||addCalendarDays(week,i)>today} onChange={event=>change('days',row.days.slice(0,i)+event.target.value+row.days.slice(i+1))}>{Object.entries(FAMILY_WEEK_DAYS).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>)}</div>
  <label>Convivência na semana (sinalização revisada)<select value={row.conduct} onChange={event=>change('conduct',event.target.value)} disabled={busy||working}>{Object.entries(FAMILY_CONDUCT).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
  <p>Se houve ocorrência confirmada, sinalize apenas “Acompanhamento necessário”; detalhes, punições, motivos e manifestações ficam restritos ao técnico. Nunca inclua dados de terceiros.</p>
  <div className="guardian-week-editor__summary"><strong>{m.submitted} resumos enviados</strong><strong>{m.reviewed} avaliações revisadas</strong><strong>{m.missing+m.retry} pendências confirmadas</strong></div>
  <div className="guardian-portal__actions"><InterfaceButton onClick={include} disabled={!valid||working||busy} variant="primary">Incluir semana no resumo</InterfaceButton>{history.some(item=>item.week===week)&&<InterfaceButton onClick={()=>{setDraft(old=>({...old,weeks:serializeGuardianWeeks(guardianWeekList(old.weeks).filter(value=>decodeGuardianWeek(value).week!==week))}));setNotice('Semana retirada da prévia. Publique para atualizar o portal.');}} disabled={busy||working}>Retirar semana</InterfaceButton>}</div>
  {notice&&<p className="ng-status-note" role="status">{notice}</p>}
 </fieldset>;
}
