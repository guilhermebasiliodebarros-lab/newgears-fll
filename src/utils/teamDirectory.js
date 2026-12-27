// This schema contains only team-facing fields, never credentials, grades or XP.
const text = (value, cap) => typeof value === 'string' ? value.trim().slice(0, cap) : '';
export const safeTeamStudent = (student) => ({
  id: text(student.id, 160),
  name: text(student.name, 120),
  specialty: text(student.specialty, 120),
  station: text(student.station, 120),
  status: student.status === 'inactive' ? 'inactive' : 'active',
});
export const safeCoach = (record) => ({
  name: text(record?.name, 120) || 'Técnico',
  specialty: text(record?.specialty, 120),
});
