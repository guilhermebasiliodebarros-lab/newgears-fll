import { useState } from 'react';
import { Pencil, UserPlus, Users } from 'lucide-react';
import { STATION_KEYS } from '../../constants/workspace';
import { navigationText } from '../../utils/workspaceNavigation';
import { belongsToStudent } from '../../utils/workflowImprovements';
import { DialogSurface } from '../../components/InterfacePrimitives';
import { ActionButton, ActionForm } from './ManagementControls';

export default function DemoStudents({ model, save }) {
  const [editing, edit] = useState(null);
  const [query, search] = useState('');
  const [scope, filter] = useState('all');
  const [notice, setNotice] = useState('');
  const roster = model.students;
  const activeCount = roster.filter((person) => person.status !== 'inactive').length;
  const statusOf = (person) => person.status !== 'inactive' ? 'Ativo' : model.directory.reserves.some((item) => item.studentId === person.id) ? 'Suplente' : 'Inativo';
  const people = roster.filter((person) => (scope === 'all' || scope === statusOf(person)) && navigationText([person.name, person.turma, person.station].join(' ')).includes(navigationText(query)));

  function storeStudent(form) {
    const name = form.get('name').trim();
    if (name.length < 2) throw new Error('Escreva o nome do aluno.');
    const person = { ...editing, id: editing.id || crypto.randomUUID(), name, turma: form.get('turma').trim(), station: form.get('station'), status: form.get('status') };
    const students = editing.id ? roster.map((old) => old.id === person.id ? person : old) : [...roster, person];
    const tasks = model.tasks.map((item) => {
      if (!item.participants?.some((owner) => owner.id === person.id)) return item;
      const participants = item.participants.map((owner) => owner.id === person.id ? { ...owner, name } : owner);
      return { ...item, participants, author: participants.map((owner) => owner.name).join(', ') };
    });
    const directory = person.status === 'active' ? { ...model.directory, reserves: model.directory.reserves.filter((item) => item.studentId !== person.id) } : model.directory;
    save({ ...model, students, tasks, directory });
    setNotice(editing.id ? 'Cadastro atualizado.' : 'Aluno cadastrado.');
    edit(null);
  }

  return <section className="smg-panel"><div className="smg-split"><div><h2><Users size={22} /> Alunos</h2>
    <p className="smg-muted">{activeCount} ativos · {roster.length - activeCount} com acesso inativo</p></div>
    <ActionButton primary onClick={() => edit({ status: 'active' })}><UserPlus size={16} /> Novo aluno</ActionButton></div>
    {notice && <p role="status" className="smg-notebox smg-text-good">{notice}</p>}
    {editing && <DialogSurface key={editing.id || 'new'} className="smg smg-preview-dialog" closeButton onClose={() => edit(null)}>
      <h2>{editing.id ? 'Editar cadastro' : 'Cadastrar aluno de teste'}</h2>
      <ActionForm onAction={storeStudent}>
        <div className="smg-fields"><label>Nome do aluno<input name="name" required minLength={2} maxLength={80} defaultValue={editing.name} /></label>
          <label>Turma<input name="turma" maxLength={40} defaultValue={editing.turma} /></label></div>
        <div className="smg-fields"><label>Estação<select aria-label="Estação" name="station" defaultValue={editing.station || ''}><option value="">Sem estação</option>{Object.values(STATION_KEYS).map((value) => <option key={value}>{value}</option>)}</select></label>
          <label>Acesso<select aria-label="Acesso" name="status" defaultValue={editing.status}><option value="active">Ativo</option><option value="inactive">Inativo</option></select></label></div>
        <div className="smg-actions"><ActionButton primary type="submit">Salvar aluno</ActionButton><ActionButton onClick={() => edit(null)}>Cancelar</ActionButton></div>
      </ActionForm>
    </DialogSurface>}
    <div className="smg-fields smg-form"><label>Buscar aluno<input type="search" value={query} onChange={(event) => search(event.target.value)} placeholder="Nome, turma ou estação" /></label>
      <label>Situação<select aria-label="Situação" value={scope} onChange={(event) => filter(event.target.value)}><option value="all">Todos os cadastros</option>{['Ativo', 'Suplente', 'Inativo'].map((value) => <option key={value}>{value}</option>)}</select></label></div>
    <ul className="smg-stack">{people.map((person) => <li key={person.id} className="smg-notebox smg-roster-line">
      <span className="smg-initials" aria-hidden="true">{person.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('')}</span>
      <div><strong>{person.name}</strong><p>{[person.turma, person.station || 'Sem estação', statusOf(person)].filter(Boolean).join(' · ')}</p></div>
      <small>{model.tasks.filter((task) => task.status !== 'done' && belongsToStudent(task, person, roster)).length} tarefa(s) aberta(s)</small>
      <ActionButton aria-label={'Editar ' + person.name} onClick={() => edit(person)}><Pencil size={15} /> Editar</ActionButton>
    </li>)}</ul>
    {!people.length && <p className="smg-notebox">Nenhum aluno corresponde aos filtros.</p>}
  </section>;
}
