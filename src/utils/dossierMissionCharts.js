import { MAX_MISSION_TRACKS, missionTestMetrics, validateMissionTrack, safeMissionId } from './missionTests.js';

export const DOSSIER_TEST_WINDOW = 12;
export const DOSSIER_TEST_STATES = {
 insufficient:'Histórico insuficiente',
 consistent:'Consistente para revisão',
 review:'Precisa de novos ajustes'
};
export const testNumber = value => value===null?'—':Number(value).toLocaleString('pt-BR',{maximumFractionDigits:1});
export const testSeconds = value => value===null?'—':testNumber(value)+' s';

/** Read-only, season-scoped projection of confirmed tests; no notes, corrections,
 * student information, internal record IDs or unrelated workspace fields. */
export function buildDossierMissionCharts(snapshot,seasonId){
 if(!safeMissionId(seasonId)||!snapshot?.ready||!Array.isArray(snapshot.tracks))return {ready:false,partial:true,series:[]};
 try{
  const list=snapshot.tracks.slice(0,MAX_MISSION_TRACKS).map(raw=>validateMissionTrack(raw,{seasonId}));
  if(new Set(list.map(track=>track.id)).size!==list.length)throw Error('Séries duplicadas');
  const series=list.sort((a,b)=>a.goal.name.localeCompare(b.goal.name,'pt-BR')||a.goal.configuration.localeCompare(b.goal.configuration,'pt-BR')||a.id.localeCompare(b.id)).map((track,index)=>{
   const metrics=missionTestMetrics(track);
   const {count,successes,failures,rate,averageTime,averageSuccessTime,bestSuccessTime,recentWithin,readiness,voided,causes}=metrics;
   const history=metrics.rows.slice(0,DOSSIER_TEST_WINDOW).reverse().map(({data},i,rows)=>({
    number:count-rows.length+i+1,date:data.date,seconds:data.seconds,outcome:data.outcome
   }));
   const scale=Math.max(0.1,track.goal.targetSeconds||0,...history.map(row=>row.seconds));
   return {key:track.id,revision:track.revision,number:index+1,name:track.goal.name,code:track.goal.code,configuration:track.goal.configuration,
    target:track.goal.targetSeconds,count,successes,failures,rate,averageTime,averageSuccessTime,bestSuccessTime,recentWithin,readiness,voided,causes,recentCount:metrics.recent.length,
    history:history.map(row=>({...row,width:Math.round(100*row.seconds/scale*100)/100})),scale};
  });
  return {ready:true,partial:Boolean(snapshot.partial||snapshot.tracks.length>MAX_MISSION_TRACKS),series};
 }catch{return {ready:false,partial:true,series:[]};}
}

export function missionChartSummary(row){
 return `${row.successes}/${row.count} acertos · ${row.failures} falhas · ${row.voided} anulada(s), excluídas`;
}
export function missionChartTimeSummary(row){
 return `Média de todas as tentativas válidas: ${testSeconds(row.averageTime)} · média dos acertos: ${testSeconds(row.averageSuccessTime)} · melhor acerto: ${testSeconds(row.bestSuccessTime)}`;
}
export function missionChartConsistency(row){
 return `${row.recentWithin}/${row.recentCount} das tentativas mais recentes cumpriram o critério${row.target===null?'':' e a meta de tempo'}. ${DOSSIER_TEST_STATES[row.readiness]}.`;
}
export function missionChartStatus(charts){
 return !charts.ready?'Testes ainda não confirmados nesta consulta.':charts.partial?'Consulta parcial: somente as séries localizadas são mostradas.':charts.series.length===0?'Nenhuma série de testes registrada nesta temporada.':`${charts.series.length} série(s) localizada(s). Cada objetivo e configuração são avaliados separadamente.`;
}
