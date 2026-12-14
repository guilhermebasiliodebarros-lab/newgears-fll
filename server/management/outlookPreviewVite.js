import { createHash } from 'node:crypto';
import { mkdir, readFile, realpath, stat, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative } from 'node:path';
import { managementEmail, ManagementError } from '../../src/utils/seasonManagement.js';

export const OUTLOOK_PREVIEW_FOLDER = 'New Gears - Teste Outlook 2027';

function signedFlowEndpoint(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  const microsoftHost = /^([\w-]+\.)+(?:environment\.api\.powerplatform\.com|logic\.azure\.com)$/.test(url.hostname);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash || !microsoftHost
    || !/\/workflows\/[\w-]+\/triggers\/[\w-]+\/paths\/invoke$/.test(url.pathname)
    || !/^[\w-]{16,}$/.test(url.searchParams.get('sig') || '')) return null;
  return url;
}

function previewMessageBody(id, message) {
  return (message.text + '\n\nProtocolo da prévia: ' + id)
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\n', '<br>');
}

async function dispatchToFlow({ id, message, email, endpoint, settingsDir, fetcher }) {
  const body = JSON.stringify({ type: 'message', attachments: [{
    contentType: 'application/vnd.microsoft.card.adaptive', contentUrl: null,
    content: {
      $schema: 'http://adaptivecards.io/schemas/adaptive-card.json', type: 'AdaptiveCard', version: '1.2',
      body: [{ type: 'TextBlock', text: previewMessageBody(id, message), wrap: true }],
    },
  }] });
  const fingerprint = createHash('sha256').update(endpoint.origin + endpoint.pathname + '\n' + email + '\n' + body).digest('hex');
  const receipts = join(settingsDir, 'receipts');
  const receipt = join(receipts, id.toLowerCase() + '.txt');
  const pending = 'pending:' + fingerprint;
  const accepted = 'accepted:' + fingerprint;
  const uncertain = () => new ManagementError('O fluxo pode já ter recebido este aviso. Confira o Outlook antes de repetir o teste.', 409);

  await mkdir(receipts, { recursive: true });
  try {
    await writeFile(receipt, pending, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const current = await readFile(receipt, 'utf8').catch(() => '');
    if (current === accepted) return;
    if (current === pending || !current) throw uncertain();
    throw new ManagementError('Este protocolo já pertence a outro aviso de teste.', 409);
  }

  let response;
  try {
    response = await fetcher(endpoint.href, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
      redirect: 'error', signal: AbortSignal.timeout(12_000),
    });
  } catch { throw uncertain(); }

  if (!response.ok) {
    if (![400, 401, 403, 404, 405, 410, 413, 415, 422, 429].includes(response.status)) throw uncertain();
    await unlink(receipt);
    if (response.status === 429) throw new ManagementError('O Power Automate limitou os envios. Aguarde um pouco e tente novamente.', 429);
    throw new ManagementError('O Power Automate recusou o aviso. Confira se o fluxo de teste está ativo e se o link privado é válido.', 503);
  }
  await writeFile(receipt, accepted);
}

async function findQueueFolder(root) {
  try {
    const oneDrive = await realpath(root);
    const folder = await realpath(join(oneDrive, OUTLOOK_PREVIEW_FOLDER));
    if (relative(oneDrive, folder) !== OUTLOOK_PREVIEW_FOLDER || !(await stat(folder)).isDirectory()) return '';
    return folder;
  } catch {
    return '';
  }
}

export async function outlookPreviewBridge({ root, recipient, flowUrl = '', directOnly = false,
  settingsDir = join(process.env.LOCALAPPDATA || tmpdir(), 'New Gears', 'Outlook Preview'), fetcher = fetch }) {
  const email = managementEmail(recipient);
  if (!email) return null;
  const storedUrl = flowUrl.trim() || (await readFile(join(settingsDir, 'flow.url'), 'utf8').catch((error) => {
    if (error.code === 'ENOENT') return '';
    return 'invalid';
  })).trim();
  if (storedUrl || directOnly) {
    const endpoint = signedFlowEndpoint(storedUrl);
    return {
      recipient: email, delivery: 'direct', ready: Boolean(endpoint),
      async enqueue(id, message) { await dispatchToFlow({ id, message, email, endpoint, settingsDir, fetcher }); },
    };
  }
  if (!root || !isAbsolute(root)) return null;
  const folder = await findQueueFolder(root);
  return {
    recipient: email, folder: OUTLOOK_PREVIEW_FOLDER, ready: Boolean(folder),
    async enqueue(id, message) {
      const destination = await findQueueFolder(root);
      if (!destination) throw new ManagementError('A pasta de teste do OneDrive está indisponível.', 503);
      const payload = JSON.stringify({ id, subject: message.subject, body: previewMessageBody(id, message) }) + '\n';
      const file = join(destination, id + '.json');
      try {
        await writeFile(file, payload, { encoding: 'utf8', flag: 'wx' });
      } catch (error) {
        if (error.code !== 'EEXIST') throw new ManagementError('Não foi possível colocar o teste na pasta do OneDrive.', 503);
        if (await readFile(file, 'utf8') !== payload) throw new ManagementError('Este protocolo já pertence a outro aviso de teste.', 409);
      }
    },
  };
}
