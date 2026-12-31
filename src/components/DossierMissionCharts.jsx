import { Activity, ArrowRight } from 'lucide-react';
import { InterfaceButton } from './InterfacePrimitives';
import { missionChartStatus, missionChartSummary, missionChartTimeSummary, missionChartConsistency, testSeconds, DOSSIER_TEST_WINDOW } from '../utils/dossierMissionCharts';
import { showDay } from '../utils/seasonManagement';

export default function DossierMissionCharts({charts,error,onRetry,onOpen}){
 return <section className="ng-dossier-card" aria-label="Desempenho dos testes do robô">
  <div className="ng-dossier-subhead"><Activity size={20}/><h4>Desempenho dos testes do robô</h4></div>
  <p role="status">{missionChartStatus(charts)}</p>
  {error&&<InterfaceButton onClick={onRetry}>Tentar consultar os testes novamente</InterfaceButton>}
  <p>Use os gráficos como evidências para explicar o desenvolvimento do robô à banca. Não são pontuação oficial; anulações ficam fora das métricas e configurações não são somadas.</p>
  {charts.ready&&charts.series.map((row,index)=><details key={row.key} open={index===0||undefined} className="ng-dossier-test-series">
   <summary><strong>{row.code?row.code+' · ':''}{row.name}</strong><span>{row.configuration}</span><span>{row.rate===null?'Sem tentativa válida':row.rate+'% de acerto · '+row.count+' tentativa(s)'}</span></summary>
   <div className="ng-dossier-test-content">
    <h5>Taxa de acerto · {row.rate===null?'—':row.rate+'%'}</h5>
    {row.rate!==null&&<div className="ng-dossier-rate" aria-hidden="true"><span style={{width:row.rate+'%'}}/></div>}
    <p>{missionChartSummary(row)}</p>
    <h5>Evolução do tempo medido</h5><p>{missionChartTimeSummary(row)}</p><p>Meta interna: {row.target===null?'não definida':testSeconds(row.target)}.</p>
    {row.history.length>0&&<><p>Até {DOSSIER_TEST_WINDOW} tentativas válidas mais recentes, da mais antiga para a mais nova. Escala: 0–{testSeconds(row.scale)}.</p>
     <div className="ng-dossier-attempt-chart">{row.history.map(attempt=><div key={attempt.number} className="ng-dossier-attempt-line"><span>#{attempt.number} · {showDay(attempt.date)}</span><div className="ng-dossier-attempt-track" aria-hidden="true"><i data-outcome={attempt.outcome} style={{width:attempt.width+'%'}}/>{row.target!==null&&<b style={{left:100*row.target/row.scale+'%'}}/>}</div><span>{testSeconds(attempt.seconds)} · {attempt.outcome==='success'?'Acerto':'Falha'}</span></div>)}</div>
     {row.target!==null&&<p>Traço vertical: meta interna de tempo.</p>}
    </>}
    <p><strong>Consistência:</strong> {missionChartConsistency(row)}</p>
    {row.causes.length>0&&<><h5>Causas prováveis de falha</h5><ul>{row.causes.map(cause=><li key={cause.id}>{cause.label}: {cause.count}</li>)}</ul></>}
   </div>
  </details>)}
  <button type="button" className="ng-text-link" onClick={onOpen}>Abrir Central de Testes <ArrowRight size={14}/></button>
 </section>;
}
