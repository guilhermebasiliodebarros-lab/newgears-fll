import { authenticate } from '../reports/firebase.js';
import { ManagementError, managementEmail, sampleOccurrenceMail } from '../../src/utils/seasonManagement.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function handleMailTest(request, env, { local = false, identify = authenticate, fetcher = fetch, outlook = null } = {}) {
  try {
    if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Método indisponível.' }, 405);
    let recipient = local ? managementEmail(outlook?.recipient || env.OUTLOOK_PREVIEW_RECIPIENT) : '';
    if (!local) {
      if (!request.headers.has('Authorization')) return json({ error: 'No site, entre com a conta autenticada do técnico para testar o envio.' }, 401);
      const account = await identify(request, env);
      if (account.role !== 'admin') return json({ error: 'O teste de entrega é exclusivo do técnico.' }, 403);
      recipient = managementEmail(account.email);
      if (!recipient) return json({ error: 'Confira o e-mail da conta do técnico.' }, 409);
    }
    const from = env.EMAIL_FROM?.trim() || 'New Gears <onboarding@resend.dev>';
    const senderAddress = from.match(/<([^<>]+)>$/)?.[1] || from;
    const testSender = /@(?:[^@\s]+\.)?resend\.dev$/i.test(senderAddress);
    const configured = Boolean(env.EMAIL_API_KEY?.trim());
    if (request.method === 'GET') {
      return json({ configured, recipient, local,
        ...(local && outlook && { outlook: { recipient: outlook.recipient, ready: outlook.ready,
          ...(outlook.delivery === 'direct' ? { delivery: 'direct' } : { folder: outlook.folder }) } }) });
    }
    if (request.headers.get('Origin') !== new URL(request.url).origin || request.headers.get('X-NewGears-Mail-Test') !== '1') return json({ error: 'Abra o teste pelo painel da equipe.' }, 403);
    if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'Pedido de teste inválido.' }, 415);
    const raw = await request.text();
    if (raw.length > 1024) return json({ error: 'Pedido muito grande.' }, 413);
    let input;
    try { input = JSON.parse(raw); } catch { return json({ error: 'Pedido de teste inválido.' }, 400); }
    if (!input || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(input.requestId)) return json({ error: 'Reabra o teste para tentar novamente.' }, 400);
    const address = managementEmail(input.recipient);
    if (!address || (!local && address !== recipient)) return json({ error: 'Use o seu próprio endereço de e-mail.' }, 400);
    if ((recipient && address !== recipient) || input.managementRecipient !== undefined || input.managementEmails !== undefined) {
      return json({ error: 'O teste de entrega usa somente o e-mail do técnico.' }, 403);
    }
    if (input.provider === 'outlook') {
      if (!local) return json({ error: 'O teste pelo Outlook está disponível na prévia local.' }, 403);
      if (!outlook?.ready) return json({ error: 'Confira a configuração do Outlook na prévia local.' }, 503);
      if (address !== outlook.recipient || input.localKey !== undefined) {
        return json({ error: 'O teste pelo Outlook usa somente o e-mail institucional configurado.' }, 403);
      }
      await outlook.enqueue(input.requestId, sampleOccurrenceMail(input.trial));
      return json({ id: input.requestId, recipient: address, status: outlook.delivery === 'direct' ? 'submitted' : 'queued', via: 'outlook' }, 202);
    }
    if (input.localKey !== undefined && (!local || typeof input.localKey !== 'string' || !/^re_[^\s]{5,200}$/.test(input.localKey))) {
      return json({ error: 'Confira a chave temporária de envio no computador.' }, 400);
    }
    const apiKey = env.EMAIL_API_KEY?.trim() || (local && input.localKey);
    if (!apiKey) return json({ error: 'Informe uma chave de teste no computador ou configure EMAIL_API_KEY no servidor.' }, 503);
    const message = sampleOccurrenceMail(input.trial);
    const response = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': 'newgears-mail-test/' + input.requestId },
      body: JSON.stringify({ ...message, from, to: [address] }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      const message = {
        401: 'O Resend recusou a chave. Confira a chave de envio e tente novamente.',
        403: testSender
          ? 'Confira a permissão da chave e o remetente. Com onboarding@resend.dev, use o e-mail da sua conta Resend.'
          : 'Confira se o remetente pertence a um domínio verificado no Resend e se a chave tem permissão de envio.',
        409: 'O provedor já está processando este teste. Tente novamente em instantes.',
        422: 'Confira o endereço de destino e o remetente configurado.',
        429: 'O limite de envio do provedor foi atingido. Aguarde antes de repetir.',
      }[response.status];
      return json({ error: message || 'O provedor não confirmou o teste. Tente novamente.' }, response.status === 429 ? 429 : 502);
    }
    const result = await response.json();
    if (!result?.id) {
      return json({ error: 'O provedor ainda não confirmou o pedido. Tente novamente.' }, 502);
    }
    return json({ id: result.id, recipient: address });
  } catch (error) {
    if (error instanceof ManagementError || error.status) return json({ error: error.message }, error.status || 400);
    return json({ error: 'O serviço de envio não respondeu. Tente novamente.' }, 502);
  }
}
