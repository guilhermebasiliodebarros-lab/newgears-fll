import { useState } from 'react';
import { managementClient } from '../../services/seasonManagement';
import { ManagementToday } from './ManagementToday';
import { ManagementConduct } from './ManagementConduct';
import SeasonXp from './SeasonXp';
import ManagementDirectory from './ManagementDirectory';
import './management.css';

export default function ManagementLive({ section, profile, seasons = [], name, technical, authenticated, students, ...props }) {
  const [archiveId, setArchive] = useState(() => new URLSearchParams(window.location.search).get('temporada') || '');
  const archives = seasons.filter((season) => season.status === 'archived' && season.managementProfile?.version === 1);
  const archive = section === 'conduct' && technical ? archives.find((season) => season.id === archiveId) : null;
  const current = archive?.managementProfile || profile;
  const season = { id: current?.seasonId, startDate: current?.startDate, name: archive?.name || name };
  const archiveFor = technical && archives.length > 0 && <label className="smg-panel smg-select">Temporada consultada<select value={archive?.id || ''} onChange={(event) => setArchive(event.target.value)}><option value="">Temporada atual</option>{archives.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>;
  const roster = archive?.teamSnapshot?.length ? archive.teamSnapshot : students;
  return <ManagementSection key={season.id + '/' + authenticated} {...props} {...{ season, section, technical, authenticated, archiveFor }} students={roster} locked={Boolean(archive)} />;
}

function ManagementSection({ season, section, technical, authenticated, archiveFor, locked, ...props }) {
  const [api] = useState(() => authenticated && season.id ? managementClient(season.id, { coachXpDb: technical ? props.db : undefined,studentXpDb: technical ? undefined : props.db }) : null);
  if (section === 'xp') return <SeasonXp api={api} technical={technical} season={season} user={props.user} db={props.db} student={props.student} />;
  if (section === 'today') return <ManagementToday {...props} {...{ api, season, technical }} />;
  if (section === 'directory') return technical ? <ManagementDirectory {...props} api={api} /> : null;
  const initialStudentId = technical ? new URLSearchParams(window.location.search).get('integrante') || '' : '';
  return <ManagementConduct {...props} {...{ api, season, technical, archiveFor, locked, initialStudentId }} />;
}
