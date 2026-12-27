const clean = (value) => typeof value === 'string' ? value.trim() : '';
export const evidencePhoto = (value) => typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);

export function evidenceMissing(record = {}) {
  return [
    !clean(record.name) && 'nome',
    !clean(record.version) && 'versão',
    !clean(record.changes) && 'mudança',
    !clean(record.testResult) && 'resultado do teste',
    !evidencePhoto(record.image) && 'foto',
  ].filter(Boolean);
}

export function engineeringRecords(robots = [], attachments = [], seasonId) {
  return [...robots.map(record => ({ ...record, kind: 'robot' })), ...attachments.map(record => ({ ...record, kind: 'attachment' }))]
    .filter(record => seasonId ? record.seasonId === seasonId || (seasonId === 'legacy' && !record.seasonId) : true)
    .map(record => ({ ...record, missing: evidenceMissing(record) }))
    .sort((a,b) => String(b.date || '').localeCompare(String(a.date || '')));
}

export function evidenceFormValidation(fd, photo) {
  if (!clean(fd.get('name'))) return 'Dê um nome à solução antes de salvar.';
  if (!clean(fd.get('version'))) return 'Identifique a versão da solução.';
  if (!clean(fd.get('changes'))) return 'Descreva o que mudou.';
  if ((!clean(fd.get('testResult')) || !evidencePhoto(photo)) && fd.get('deferEvidence') !== 'yes')
    return 'Registre o resultado e a foto, ou marque que vai completar a evidência depois.';
  return '';
}

export const evidenceFormFields = (fd) => ({
  name: clean(fd.get('name')).slice(0, 100),
  version: clean(fd.get('version')).slice(0, 40),
  changes: clean(fd.get('changes')).slice(0, 1200),
  testResult: clean(fd.get('testResult')).slice(0, 1000),
});
