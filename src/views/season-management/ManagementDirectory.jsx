import { useState } from 'react';
import { Mail, UserPlus } from 'lucide-react';
import { ActionButton, ActionForm, ResourceState } from './ManagementControls';
import { useManagementResource } from './useManagementResource';
import MailTestPanel from './MailTestPanel';

export default function ManagementDirectory({ api, students, onNavigate, demo, tokenForCoach }) {
  const resource = useManagementResource(api, { section: 'directory' }, Boolean(api));
  const [saved, setSaved] = useState(null);
  const directory = saved || resource.data;
  const inactive = students.filter((item) => item.status === 'inactive');
  const [candidateId, setCandidateId] = useState('');
  const candidate = inactive.find((item) => item.id === candidateId) || inactive[0];
  const reserve = directory?.reserves.find((item) => item.studentId === candidate?.id);
  const [studentEmailId, selectStudentEmailId] = useState('');
  const emailStudent = students.find((item) => item.id === studentEmailId) || students.find((item) => item.status !== 'inactive');
  const emailRecord = useManagementResource(api, { section: 'conduct', studentId: emailStudent?.id }, Boolean(api && emailStudent));
  const update = ({ directory: next }) => setSaved(next);
  return <section className="smg">
    <header className="smg-title"><Mail size={26} /><div><h2>Gestão da temporada</h2><p>Configure os avisos e organize a formação dos suplentes.</p></div></header>
    {!api && <p className="smg-callout">Entre pelo acesso autenticado para configurar endereços ou cadastrar suplentes.</p>}
    <ResourceState resource={resource} />
    {directory && <>
      <div className="smg-grid">
        <section className="smg-panel">
          <h3><Mail size={19} /> Destinatários da equipe</h3>
          <p className="smg-muted">Cada destinatário recebe um aviso individual com a contagem e as datas. O relato fica no painel de convivência.</p>
          {!directory.mailReady && <p className="smg-text-warn">Configure o serviço de envio no Cloudflare para ativar os avisos.</p>}
          {demo && <p className="smg-text-good">As ocorrências fictícias aparecem na Caixa de teste. <button type="button" className="smg-link" onClick={() => onNavigate('outbox')}>Testar entrega no meu e-mail</button></p>}
          <ActionForm onAction={(values) => api.write({ action: 'save-contacts', coachEmail: values.get('coachEmail'), managementEmails: values.get('managementEmails').split(/[,\n]+/).map((value) => value.trim()).filter(Boolean), emailEnabled: values.has('emailEnabled') })} onSuccess={update}>
            <label>E-mail do técnico<input type="email" name="coachEmail" defaultValue={directory.contacts.coachEmail} maxLength={254} /></label>
            <label>E-mails da gestão<textarea name="managementEmails" rows={3} defaultValue={directory.contacts.managementEmails.join('\n')} maxLength={1280} /><small>Um por linha, até cinco endereços.</small></label>
            <label className="smg-checkbox"><input type="checkbox" name="emailEnabled" defaultChecked={directory.contacts.emailEnabled} disabled={!directory.mailReady} /> Enviar avisos ao confirmar ocorrências</label>
            <ActionButton type="submit" primary>Salvar destinatários</ActionButton>
          </ActionForm>
        </section>
        <section className="smg-panel">
          <h3>E-mail do aluno</h3>
          {emailStudent ? <>
            <label className="smg-select">Integrante<select value={emailStudent.id} onChange={(event) => selectStudentEmailId(event.target.value)}>{students.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <ResourceState resource={emailRecord} />
            {emailRecord.data && <ActionForm key={emailStudent.id} onAction={(values) => api.write({ action: 'student-email', studentId: emailStudent.id, email: values.get('email') })}>
              <label>Endereço para os avisos<input type="email" name="email" defaultValue={emailRecord.data.member.email} maxLength={254} /></label>
              <ActionButton type="submit" primary>Salvar e-mail do aluno</ActionButton>
            </ActionForm>}
          </> : <p className="smg-muted">Cadastre os integrantes para configurar seus endereços.</p>}
        </section>
      </div>
      <section className="smg-panel">
        <h3><UserPlus size={19} /> Suplentes em formação</h3>
        {directory.reserves.length ? <ul className="smg-stack">{directory.reserves.map((item) => {
          const person = students.find((student) => student.id === item.studentId);
          return <li className="smg-notebox" key={item.studentId}><strong>{person?.name || 'Cadastro indisponível'}</strong><p>{item.ready ? 'Pronto para assumir vaga' : 'Em formação'}{item.note ? ' · ' + item.note : ''}</p></li>;
        })}</ul> : <p className="smg-muted">Nenhum suplente cadastrado neste ciclo.</p>}
        {candidate ? <>
          <label className="smg-select">Cadastro inativo<select value={candidate.id} onChange={(event) => setCandidateId(event.target.value)}>{inactive.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <ActionForm key={candidate.id} onAction={(values) => api.write({ action: 'reserve', studentId: candidate.id, note: values.get('note'), ready: values.has('ready'), remove: values.has('remove') })} onSuccess={update}>
            <label>Disponibilidade e formação<textarea rows={2} maxLength={240} name="note" defaultValue={reserve?.note} /></label>
            <label className="smg-checkbox"><input type="checkbox" name="ready" defaultChecked={reserve?.ready} /> Pode assumir uma vaga</label>
            {reserve && <label className="smg-checkbox"><input type="checkbox" name="remove" /> Tirar da lista de suplentes</label>}
            <ActionButton type="submit" primary>Salvar suplente</ActionButton>
          </ActionForm>
        </> : <p className="smg-muted">Os cadastros inativos podem participar da lista de suplentes.</p>}
        <div className="smg-actions"><ActionButton onClick={() => onNavigate('students')}>Abrir integrantes</ActionButton><ActionButton onClick={() => onNavigate('rotation')}>Ver rodízio</ActionButton></div>
      </section>
    </>}
    {!demo && <MailTestPanel tokenForCoach={tokenForCoach} />}
  </section>;
}
