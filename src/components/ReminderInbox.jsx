import { useEffect, useMemo, useState } from 'react';
import { Bell } from 'lucide-react';
import { loadReminderInbox } from '../services/weeklyReports';
import { buildReminders, DEFAULT_REMINDERS } from '../utils/reminders';
import { teamDay, teamTime } from '../utils/seasonManagement';

export default function ReminderInbox({ user, seasonId, tasks, students, authenticated = false, reportsVersion = '', simulatedNow, onOpen }) {
  const [remote, setRemote] = useState({});
  const [now, setNow] = useState(() => Date.now());
  const identity = `${authenticated ? user?.uid || '' : user?.studentId || 'legacy'}:${user?.type || ''}:${seasonId}`;
  useEffect(() => {
    if (simulatedNow !== undefined) return undefined;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); };
  }, [simulatedNow]);
  useEffect(() => {
    if (!authenticated || !user?.uid) return undefined;
    let active = true;
    const refresh = async () => { if (document.hidden) return; try { const data = await loadReminderInbox(); if (active) setRemote({ identity, ...data }); } catch (issue) { if (active) setRemote({ identity, error: issue.message }); } };
    void refresh(); const timer = setInterval(refresh, 5 * 60000);
    const visible = () => { if (!document.hidden) void refresh(); }; document.addEventListener('visibilitychange', visible);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [authenticated, user?.uid, identity, reportsVersion]);
  const state = remote.identity === identity && (!remote.seasonId || remote.seasonId === seasonId) ? remote : {};
  const clock = simulatedNow ?? now;
  const today = teamDay(new Date(clock));
  const time = teamTime(clock);
  const items = useMemo(() => [...buildReminders({ user, students, tasks, today, time, config: { ...(state.config || DEFAULT_REMINDERS), reports: false } }),
    ...(state.items || []).filter((item) => item.kind === 'report')], [user, students, tasks, today, time, state.config, state.items]);
  const late = items.filter((item) => item.overdue);
  const reminders = items.filter((item) => !item.overdue);
  const renderItem = (item) => <button key={item.id} type="button" onClick={() => onOpen(item.tab, item.tab === 'kanban' ? item.entityId : undefined)}
    className="block w-full rounded-xl border border-white/10 bg-black/15 p-3 text-left hover:bg-white/5">
    <span className="block text-sm font-bold text-white">{item.title}</span><span className="mt-1 block text-xs text-slate-300">{item.detail}</span>
  </button>;

  return <div className="mx-auto max-w-[1536px]">
    <div aria-live="polite">
      {late.length > 0 && <section aria-label="Prazos vencidos" className="mb-3 rounded-2xl border border-rose-300/30 bg-rose-400/10 p-3">
        <h3 className="mb-2 text-sm font-bold text-rose-100"><Bell size={16} className="mr-2 inline" />Prazos vencidos</h3>
        <div className="max-h-60 space-y-2 overflow-y-auto">{late.map(renderItem)}</div>
      </section>}
    </div>
    {(reminders.length > 0 || state.error) && <details className="mb-4 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-sm text-slate-200">
      <summary className="cursor-pointer font-bold"><Bell size={15} className="mr-2 inline" />{reminders.length} lembrete(s) para acompanhar</summary>
      {state.error && <p role="status" className="mt-3 text-xs text-amber-200">Os avisos de relatórios não puderam ser atualizados. {state.error}</p>}
      <div className="mt-3 max-h-72 space-y-2 overflow-y-auto">{reminders.map(renderItem)}</div>
    </details>}
  </div>;
}
