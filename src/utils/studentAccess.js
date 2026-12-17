export const INACTIVE_STUDENT_MESSAGE = 'Seu acesso foi inativado porque você não faz mais parte da equipe New Gears. Se acredita que houve um engano ou deseja retornar, entre em contato com o técnico da equipe.';

export function resolveLegacyStudentLogin(students, username, password) {
  const userClean = username.trim().toLowerCase();
  const passClean = password.trim();
  const matches = students.filter((item) => item.username && item.username.toLowerCase().trim() === userClean && item.password === passClean);
  const student = matches.find((item) => item.status !== 'inactive');
  if (student) return { student, error: '' };
  return { student: null, error: matches.length ? INACTIVE_STUDENT_MESSAGE : 'Usuário ou senha incorretos.' };
}
