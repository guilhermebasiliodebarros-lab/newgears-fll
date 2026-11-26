import { useState } from 'react';
import LogbookView from '../LogbookView';
import AgendaView from '../AgendaView';
import * as calendar from '../../utils/agenda';
import * as logbook from '../../utils/logbook';
import { DEMO_DAY, DEMO_SEASON, DEMO_WEEK, demoStorage } from './demoStore';
import { ActionButton, ActionForm } from './ManagementControls';

export function DemoLogbook({ model, technical, student, save, onOpenTask }) {
  const [selected, select] = useState(student?.id || model.students[0]?.id);
  const [search, setSearch] = useState('');
  const [nameQuery, setNameQuery] = useState('');
  const [week, setWeek] = useState('all');
  const [draft, setDraft] = useState('');
  const [deleting, setDeleting] = useState(null);
  const entries = technical ? model.entries : model.entries.filter((entry) => logbook.getLogbookStudentId(entry) === student?.id);
  const tasks = model.tasks.map((task) => ({ ...task, seasonId: DEMO_SEASON.id }));
  async function submit(event, { draftId }) {
    const form = new FormData(event.currentTarget);
    const text = String(form.get('entry') || '').trim();
    if (!student || !text || technical) return false;
    const linkedTaskIds = JSON.parse(form.get('linkedTaskIds') || '[]');
    const entry = { id: draftId, refPath: 'students/' + student.id + '/logbook/' + draftId, studentName: student.name, date: DEMO_DAY + 'T13:50:00Z', weekId: DEMO_WEEK.id, weekName: DEMO_WEEK.weekName, text, linkedTaskIds };
    save({ ...model, entries: [entry, ...model.entries.filter((item) => item.id !== draftId)] });
    setDraft('');
    return true;
  }
  return <div className="smg-records">
    {deleting && <div className="smg-panel"><p>Excluir este registro do diário de teste?</p><div className="smg-actions"><ActionButton onClick={() => { save({ ...model, entries: model.entries.filter((item) => item.id !== deleting.id) }); setDeleting(null); }}>Confirmar exclusão</ActionButton><ActionButton onClick={() => setDeleting(null)}>Cancelar</ActionButton></div></div>}
    <LogbookView {...logbook} generalSeason isAdmin={technical} students={model.students} student={student} tasks={tasks} seasonId={DEMO_SEASON.id} onOpenTask={onOpenTask}
      currentWeekData={DEMO_WEEK} logbookEntries={entries} draftScope={'preview/' + model.scope + '/' + student?.id} draftStorage={demoStorage}
      buildLogbookWeekOptions={(items) => logbook.buildLogbookWeekOptions(items, DEMO_WEEK)}
      adminLogbookStudentId={selected} setAdminLogbookStudentId={select} adminLogbookStudentQuery={nameQuery} setAdminLogbookStudentQuery={setNameQuery}
      adminLogbookSearchQuery={search} setAdminLogbookSearchQuery={setSearch} studentLogbookSearchQuery={search} setStudentLogbookSearchQuery={setSearch}
      adminLogbookWeekFilter={week} setAdminLogbookWeekFilter={setWeek} studentLogbookWeekFilter={week} setStudentLogbookWeekFilter={setWeek}
      studentLogbookDraft={draft} setStudentLogbookDraft={setDraft} handleDeleteLogbookEntry={setDeleting} handleLogbookSubmit={submit} />
  </div>;
}

export function DemoAgenda({ model, technical, student, save, onOpenTask }) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('all');
  const [scope, setScope] = useState('all');
  const [editing, edit] = useState(null);
  const [deleting, setDeleting] = useState('');
  const reference = calendar.parseAgendaDate(DEMO_DAY);
  const events = model.events;
  function saveEvent(values) {
    const title = values.get('title').trim();
    if (!title) throw new Error('Informe o nome do evento.');
    const item = { ...editing, ...Object.fromEntries(values), title, id: editing.id || crypto.randomUUID(), author: editing.author || (technical ? 'Técnico de teste' : student.name) };
    save({ ...model, events: [...events.filter((event) => event.id !== item.id), item] });
    edit(null);
  }
  return <div className="smg-records">
    {editing && <section className="smg-panel"><h2>{editing.id ? 'Editar evento' : 'Novo evento'}</h2>
      <ActionForm onAction={saveEvent}>
        <label>Nome do evento<input name="title" required maxLength={140} defaultValue={editing.title} autoFocus /></label>
        <div className="smg-fields"><label>Data<input name="date" type="date" required defaultValue={editing.date || DEMO_DAY} /></label><label>Horário<input name="time" type="time" defaultValue={editing.time} /></label></div>
        <div className="smg-fields"><label>Tipo<select name="type" defaultValue={editing.type || 'Treino'}>{calendar.EVENT_TYPE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
          <label>Prioridade<select name="priority" defaultValue={editing.priority || 'normal'}>{calendar.EVENT_PRIORITY_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label></div>
        <label>Local<input name="location" maxLength={180} defaultValue={editing.location} /></label>
        <label>Descrição<textarea name="description" rows={2} maxLength={1200} defaultValue={editing.description} /></label>
        <div className="smg-actions"><ActionButton primary type="submit">Salvar evento</ActionButton><ActionButton onClick={() => edit(null)}>Cancelar</ActionButton></div>
      </ActionForm></section>}
    {deleting && <div className="smg-panel"><p>Excluir este evento de teste?</p><div className="smg-actions"><ActionButton onClick={() => { save({ ...model, events: events.filter((item) => item.id !== deleting) }); setDeleting(''); }}>Confirmar exclusão</ActionButton><ActionButton onClick={() => setDeleting('')}>Cancelar</ActionButton></div></div>}
    <AgendaView {...calendar} seasonTools={{ tasks: model.tasks, students: model.students, date: DEMO_DAY, onOpenTask }}
      isAdmin={technical} viewAsStudent={technical ? null : student} events={events} setModal={({ data }) => { edit(data || { status: 'planejado' }); setDeleting(''); }}
      agendaSearchQuery={search} setAgendaSearchQuery={setSearch} agendaTypeFilter={type} setAgendaTypeFilter={setType} agendaScopeFilter={scope} setAgendaScopeFilter={setScope}
      getAgendaDayOffset={(day) => calendar.getAgendaDayOffset(day, reference)} matchesAgendaScope={(item, filter) => calendar.matchesAgendaScope(item, filter, reference)}
      getAgendaRelativeLabel={(day) => calendar.getAgendaRelativeLabel(day, reference)} getEventStatusValue={(item) => calendar.getEventStatusValue(item, DEMO_DAY)}
      handleDeleteEvent={setDeleting} handleCycleEventStatus={(event) => {
        const status = { planejado: 'confirmado', confirmado: 'concluido', concluido: 'planejado' }[calendar.getEventStatusValue(event, DEMO_DAY)];
        save({ ...model, events: events.map((item) => item.id === event.id ? { ...item, status } : item) });
      }} />
  </div>;
}
