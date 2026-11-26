import { managementContacts, occurrenceEmail, occurrenceRecipients, occurrenceWindow, teamDay } from '../../src/utils/seasonManagement.js';

export const mailReady = (env) => {
  try {
    const site = new URL(env.APP_URL);
    return Boolean(env.EMAIL_API_KEY && env.EMAIL_FROM && site.protocol === 'https:');
  } catch { return false; }
};

export function newOccurrenceMail({ env, settings, member, occurrence, now, seasonId, studentId }) {
  const contacts = managementContacts(settings);
  if (!contacts.emailEnabled || !mailReady(env) || !member.email) return null;
  const day = teamDay(new Date(occurrence.confirmation.at));
  const window = occurrenceWindow(member.occurrences, day);
  const openedReview = member.cases.some((item) => item.id === occurrence.id && item.status === 'open');
  const link = new URL(env.APP_URL);
  link.searchParams.set('area', 'convivencia');
  link.searchParams.set('temporada', seasonId);
  link.searchParams.set('integrante', studentId);
  return {
    status: 'queued', createdAt: now, attemptedAt: '', recipients: occurrenceRecipients(contacts, member.email),
    message: { from: env.EMAIL_FROM, ...occurrenceEmail(occurrence, window, openedReview, link.href) },
  };
}

export function occurrenceMailView(job, env, settings, member, now = Date.now()) {
  if (job) {
    const stale = job.status === 'sending' && now - Date.parse(job.attemptedAt) >= 120_000;
    return { status: stale ? 'queued' : job.status, recipients: job.recipients, sentAt: job.sentAt || '', message: { subject: job.message.subject, text: job.message.text } };
  }
  if (!settings?.emailEnabled) return { status: 'disabled' };
  if (!mailReady(env)) return { status: 'unconfigured' };
  if (!member.email) return { status: 'missing-student' };
  return { status: 'not-sent' };
}

export async function deliverOccurrenceMail({ store, root, studentId, id, env, now, requireOpenSeason, fetcher = fetch }) {
  const path = root + '/mail/' + studentId + '__' + id;
  const result = await store.transaction(async (tx) => {
    await requireOpenSeason(tx);
    const [job, config, member] = await Promise.all([tx.get(path), tx.get(root), tx.get(root + '/members/' + studentId)]);
    if (!job) return null;
    if (job.status === 'sent' || job.status === 'expired') return { job };
    if (!config?.emailEnabled || !mailReady(env)) return { job, status: 'paused' };
    if (!member?.occurrences.some((item) => item.id === id && item.status === 'confirmed')) return { job, status: 'cancelled' };
    if (job.status === 'sending' && Date.parse(now) - Date.parse(job.attemptedAt) < 120_000) return { job };
    // Resend retains an idempotency key for 24 hours. Avoid a second send after that window.
    if (job.firstAttemptAt && Date.parse(now) - Date.parse(job.firstAttemptAt) >= 23 * 3_600_000) {
      tx.set(path, { status: 'expired' }, true);
      return { job: { ...job, status: 'expired' } };
    }
    const claimed = { ...job, status: 'sending', attemptedAt: now, firstAttemptAt: job.firstAttemptAt || now };
    tx.set(path, claimed);
    return { job: claimed, send: true };
  });
  if (!result) return null;
  const { job } = result;
  if (!result.send) return { ...job, status: result.status || job.status };

  let status = 'failed';
  try {
    const keyBytes = new TextEncoder().encode(root + '/' + studentId + '/' + id);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', keyBytes)), (byte) => byte.toString(16).padStart(2, '0')).join('');
    const response = await fetcher('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + env.EMAIL_API_KEY, 'Content-Type': 'application/json',
        'Idempotency-Key': 'newgears-convivencia/' + hash,
      },
      body: JSON.stringify(job.recipients.map((email) => ({ ...job.message, to: [email] }))),
      signal: AbortSignal.timeout(12_000),
    });
    if (response.ok) status = 'sent';
    await response.arrayBuffer();
  } catch {
    // The same payload and idempotency key are kept for a retry after a provider interruption.
  }

  const sentAt = status === 'sent' ? now : '';
  await store.transaction(async (tx) => {
    const latest = await tx.get(path);
    if (latest?.status === 'sending' && latest.attemptedAt === now) tx.set(path, { status, sentAt }, true);
  });
  return { ...job, status, sentAt };
}
