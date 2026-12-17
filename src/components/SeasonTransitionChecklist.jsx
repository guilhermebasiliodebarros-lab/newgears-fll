import { useState } from 'react';

export default function SeasonTransitionChecklist({ tasks, events, lock, startDate }) {
  const [management, setManagement] = useState(() => lock ? lock.options.managementVersion === 1 : true);
  const [decideLater, setDecideLater] = useState(() => lock?.options.startDatePending === true);
  const pending = management && decideLater;
  const carriedStudents = lock?.options.studentIds?.length || 0;
  return <div className="space-y-4 rounded-2xl border border-cyan-300/15 bg-black/15 p-4 text-sm text-slate-300">
    {lock && <p role="status" className="rounded-xl bg-amber-300/10 p-3 text-amber-100">Há um encerramento em andamento. Continuar retomará as escolhas já salvas, sem criar outra temporada.</p>}
    <p>{tasks.filter((task) => task.status !== 'done').length} tarefas abertas · {events.filter((event) => !['concluido', 'concluído', 'done', 'cancelado', 'complete'].includes(event.status)).length} compromissos a revisar</p>
    {management && <label className="flex gap-2">
      <input type="checkbox" name="startDatePending" checked={decideLater} disabled={Boolean(lock)} onChange={(event) => setDecideLater(event.target.checked)} />
      <span>Definir a data depois<span className="mt-1 block text-xs text-slate-400">O histórico é arquivado agora. No próximo ciclo, informe o primeiro treino em Rodízio, no planejamento da temporada.</span></span>
    </label>}
    {!pending && <label className="block">Início do próximo ciclo<input name="nextStartDate" type="date" required defaultValue={lock?.options.startDate || startDate} readOnly={Boolean(lock)} className="ml-3 rounded-xl border border-white/15 bg-[#111827] p-2 text-white" /></label>}
    <label className="flex gap-2"><input name="carryTasks" type="checkbox" defaultChecked={lock?.options.carryTasks || false} disabled={Boolean(lock)} />Continuar tarefas abertas na próxima temporada</label>
    <label className="flex gap-2"><input name="carryEvents" type="checkbox" defaultChecked={lock?.options.carryEvents || false} disabled={Boolean(lock)} />Continuar compromissos pendentes na próxima temporada</label>
    <label className="flex gap-2"><input name="carryProject" type="checkbox" defaultChecked={lock?.options.carryProject !== false} disabled={Boolean(lock)} />Continuar o projeto de inovação na próxima temporada</label>
    <label className="flex gap-2"><input name="nextManagement" type="checkbox" checked={management} onChange={(event) => setManagement(event.target.checked)} disabled={Boolean(lock)} /><span>Ativar a nova gestão no próximo ciclo<span className="mt-1 block text-xs text-slate-400">Painel Hoje, atividades das 07h às 11h, pausa das 09h às 09h30 e avaliação final até 11h20. Os registros privados usam o acesso autenticado.</span></span></label>
    <p className="text-xs text-slate-400">{carriedStudents
      ? 'A retomada usa os integrantes já salvos para este encerramento.'
      : 'O novo ciclo começa com a equipe vazia. Cadastre os aprovados após o processo seletivo. Os cadastros atuais e seus registros ficam disponíveis no histórico.'}</p>
    <label className="flex gap-2 font-bold"><input type="checkbox" name="reviewedTransition" required />Conferi o arquivamento, as pendências e o início do novo ciclo.</label>
  </div>;
}
