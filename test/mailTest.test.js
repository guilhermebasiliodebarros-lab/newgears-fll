import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OUTLOOK_PREVIEW_FOLDER, outlookPreviewBridge } from '../server/management/outlookPreviewVite.js';
import { handleMailTest } from '../server/management/mailTest.js';
import { seasonTab } from '../src/utils/workspaceNavigation.js';
import { newCompetitionPlan } from '../src/utils/competition.js';

export async function runMailTestTests() {
  const origin = 'https://team.example.test';
  const route = origin + '/api/team-management/mail-test';
  const id = crypto.randomUUID();
  const email = 'coach@example.test';
  const calls = [];
  async function invoke({ method = 'POST', local = false, role = 'admin', headers = {}, recipient = email, requestId = id, managementRecipient, managementEmails, localKey, trial, provider, outlook, status = 200, env = { EMAIL_API_KEY: 'private-test-key' } } = {}) {
    const request = new Request(route, { method, headers: { Authorization: 'Bearer fixture', Origin: origin, 'X-NewGears-Mail-Test': '1', 'Content-Type': 'application/json', ...headers },
      ...(method === 'POST' ? { body: JSON.stringify({ recipient, requestId, managementRecipient, managementEmails, localKey, trial, provider, subject: 'ignored', text: 'ignored' }) } : {}) });
    const result = await handleMailTest(request, env, {
      local, outlook, identify: async () => { assert.equal(local, false); return { role, email }; },
      fetcher: async (url, options) => {
        const payload = JSON.parse(options.body);
        calls.push({ url, key: options.headers['Idempotency-Key'], payload });
        return Response.json({ id: 'provider-receipt' }, { status });
      },
    });
    assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
    return [result.status, await result.json()];
  }
  assert.deepEqual(await invoke({ method: 'GET', local: true, env: {} }), [200, { configured: false, recipient: '', local: true }]);
  assert.deepEqual(await invoke({ method: 'GET' }), [200, { configured: true, recipient: email, local: false }]);
  const verifiedEnv = { EMAIL_API_KEY: 'private-test-key', EMAIL_FROM: 'New Gears <avisos@novo.example.test>' };
  const managementRecipient = 'school@example.test';
  assert.deepEqual(await invoke({ method: 'GET', local: true, env: verifiedEnv }), [200, { configured: true, recipient: '', local: true }]);
  assert.equal((await invoke({ local: true, managementRecipient }))[0], 403);
  assert.equal((await invoke({ env: verifiedEnv, managementRecipient }))[0], 403);
  assert.equal((await handleMailTest(new Request(route), {})).status, 401);
  assert.equal((await invoke({ role: 'student' }))[0], 403);
  assert.equal((await invoke({ recipient: 'other@example.test' }))[0], 400);
  assert.equal((await invoke({ headers: { Origin: 'https://elsewhere.test' }, local: true }))[0], 403);
  assert.equal((await invoke({ local: true, headers: { 'X-NewGears-Mail-Test': '' } }))[0], 403);
  assert.equal((await invoke({ local: true, env: {} }))[0], 503);
  assert.equal((await invoke({ localKey: 're_fake_fixture' }))[0], 400);
  assert.equal(calls.length, 0);
  assert.deepEqual(await invoke(), [200, { id: 'provider-receipt', recipient: email }]);
  assert.deepEqual(calls[0].payload.to, [email]);
  assert.match(calls[0].payload.subject, /^\[TESTE\]/);
  assert.match(calls[0].payload.text, /22\/02\/2027/);
  assert.doesNotMatch(calls[0].payload.text, /ignored/);
  assert.equal(calls[0].url, 'https://api.resend.com/emails');
  assert.equal((await invoke({ local: true }))[0], 200);
  assert.equal(calls[0].key, calls[1].key);
  assert.equal((await invoke({ local: true, localKey: 're_fake_fixture', env: {} }))[0], 200);
  assert.equal('localKey' in calls[2].payload, false);
  const trial = { date: '2027-03-09', through: '2027-03-10', first: '2027-03-02', count: 3, openedReview: true, facts: 'private-details' };
  assert.equal((await invoke({ trial }))[0], 200);
  assert.match(calls.at(-1).payload.text, /09\/03\/2027/);
  assert.match(calls.at(-1).payload.text, /16\/03\/2027/);
  assert.match(calls.at(-1).payload.text, /3 ocorrência/);
  assert.match(calls.at(-1).payload.text, /Foi aberta uma revisão/);
  assert.doesNotMatch(calls.at(-1).payload.text, /private-details|ignored/);
  const before = calls.length;
  for (const change of [{ count: -1 }, { first: '2027-02-11' }, { through: 'texto' }, { openedReview: 'sim' }, { date: '2027-03-11' }]) {
    assert.equal((await invoke({ trial: { ...trial, ...change } }))[0], 400);
  }
  assert.equal(calls.length, before);
  assert.equal((await invoke({ status: 403 }))[0], 502);
  assert.equal((await invoke({ status: 429 }))[0], 429);
  const lockedEnv = { ...verifiedEnv, OUTLOOK_PREVIEW_RECIPIENT: email };
  const beforeSingleRecipientChecks = calls.length;
  assert.deepEqual(await invoke({ method: 'GET', local: true, env: lockedEnv }), [200, { configured: true, recipient: email, local: true }]);
  assert.equal((await invoke({ local: true, env: verifiedEnv, managementRecipient }))[0], 403);
  assert.equal((await invoke({ local: true, env: lockedEnv, managementEmails: [managementRecipient] }))[0], 403);
  assert.equal((await invoke({ local: true, env: lockedEnv, recipient: managementRecipient }))[0], 403);
  assert.equal(calls.length, beforeSingleRecipientChecks);
  assert.deepEqual(await invoke({ local: true, env: lockedEnv, trial }), [200, { id: 'provider-receipt', recipient: email }]);
  assert.deepEqual(calls.at(-1).payload.to, [email]);
  assert.equal(calls.at(-1).payload.from, verifiedEnv.EMAIL_FROM);
  assert.equal(calls.at(-1).key, 'newgears-mail-test/' + id);
  const root = await mkdtemp(join(tmpdir(), 'newgears-outlook-preview-'));
  const folder = join(root, OUTLOOK_PREVIEW_FOLDER);
  const file = join(folder, id + '.json');
  await mkdir(folder);
  try {
    const outlook = await outlookPreviewBridge({ root, recipient: email, settingsDir: root });
    assert.deepEqual((await invoke({ method: 'GET', local: true, outlook }))[1].outlook, { recipient: email, folder: OUTLOOK_PREVIEW_FOLDER, ready: true });
    assert.equal('outlook' in (await invoke({ method: 'GET', outlook }))[1], false);
    assert.equal((await invoke({ provider: 'outlook', outlook }))[0], 403);
    assert.equal((await invoke({ local: true, provider: 'outlook' }))[0], 503);
    assert.equal((await invoke({ local: true, provider: 'outlook', outlook, recipient: managementRecipient }))[0], 403);
    assert.equal((await invoke({ local: true, provider: 'outlook', outlook, managementRecipient }))[0], 403);
    assert.deepEqual(await readdir(folder), []);
    const sendsBeforeOutlook = calls.length;
    const previewSend = () => invoke({ local: true, provider: 'outlook', outlook, trial });
    assert.deepEqual(await previewSend(), [202, { id, recipient: email, status: 'queued', via: 'outlook' }]);
    assert.equal((await previewSend())[0], 202);
    assert.equal(calls.length, sendsBeforeOutlook);
    assert.deepEqual(await readdir(folder), [id + '.json']);
    const payload = JSON.parse(await readFile(file, 'utf8'));
    assert.deepEqual(Object.keys(payload), ['id', 'subject', 'body']);
    assert.match(payload.subject, /^\[TESTE\]/);
    assert.match(payload.body, /16\/03\/2027/);
    assert.doesNotMatch(payload.body, /private-details|ignored|@example\.test/);
    assert.equal((await invoke({ local: true, provider: 'outlook', outlook }))[0], 409);

    const address = 'https://preview.environment.api.powerplatform.com/powerautomate/automations/direct/workflows/fixture/triggers/manual/paths/invoke?sig=fixture_signature_0001';
    const flowCalls = [];
    let flowStatus = 202;
    const direct = await outlookPreviewBridge({ root, recipient: email, settingsDir: root, flowUrl: address,
      fetcher: async (url, options) => {
        flowCalls.push({ url, options });
        return new Response(null, { status: flowStatus });
      },
    });
    const directSend = (overrides = {}) => invoke({ local: true, provider: 'outlook', outlook: direct, trial, ...overrides });
    assert.deepEqual((await directSend({ method: 'GET' }))[1].outlook, { recipient: email, ready: true, delivery: 'direct' });
    assert.equal((await directSend({ local: false }))[0], 403);
    assert.equal((await directSend({ managementRecipient }))[0], 403);
    assert.equal((await directSend({ recipient: managementRecipient }))[0], 403);
    assert.equal(flowCalls.length, 0);
    const directId = crypto.randomUUID();
    assert.deepEqual(await directSend({ requestId: directId }), [202, { id: directId, recipient: email, status: 'submitted', via: 'outlook' }]);
    assert.equal((await directSend({ requestId: directId }))[0], 202);
    assert.equal(flowCalls.length, 1);
    assert.equal(flowCalls[0].url, address);
    assert.equal(flowCalls[0].options.redirect, 'error');
    const directPayload = JSON.parse(flowCalls[0].options.body);
    assert.deepEqual(Object.keys(directPayload), ['type', 'attachments']);
    assert.equal(directPayload.type, 'message');
    assert.equal(directPayload.attachments[0].contentType, 'application/vnd.microsoft.card.adaptive');
    assert.match(directPayload.attachments[0].content.body[0].text, new RegExp(directId));
    assert.doesNotMatch(flowCalls[0].options.body, /private-details|ignored|@example\.test/);
    assert.deepEqual(await readdir(folder), [id + '.json']);

    const rejectedId = crypto.randomUUID();
    flowStatus = 403;
    assert.equal((await directSend({ requestId: rejectedId }))[0], 503);
    flowStatus = 202;
    assert.equal((await directSend({ requestId: rejectedId }))[0], 202);

    const uncertainId = crypto.randomUUID();
    const beforeUncertain = flowCalls.length;
    flowStatus = 502;
    assert.equal((await directSend({ requestId: uncertainId }))[0], 409);
    assert.equal((await directSend({ requestId: uncertainId }))[0], 409);
    assert.equal(flowCalls.length, beforeUncertain + 1);

    const invalid = await outlookPreviewBridge({ root, recipient: email, settingsDir: root,
      flowUrl: address.replace('environment.api.powerplatform.com', 'untrusted.example.test'),
    });
    assert.equal((await directSend({ outlook: invalid }))[0], 503);
    const unset = await outlookPreviewBridge({ root, recipient: email, settingsDir: root, directOnly: true });
    assert.deepEqual((await directSend({ method: 'GET', outlook: unset }))[1].outlook, { recipient: email, ready: false, delivery: 'direct' });
    assert.equal((await directSend({ outlook: unset }))[0], 503);
    assert.deepEqual(await readdir(folder), [id + '.json']);
  } finally {
    await unlink(file).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    const receipts = join(root, 'receipts');
    const receiptFiles = await readdir(receipts).catch((error) => { if (error.code !== 'ENOENT') throw error; return null; });
    if (receiptFiles) {
      await Promise.all(receiptFiles.map((name) => unlink(join(receipts, name))));
      await rmdir(receipts);
    }
    await rmdir(folder);
    await rmdir(root);
  }

  for (const id of ['rounds', 'rubrics', 'sprint', 'strategy', 'mission', 'evaluations']) {
    assert.equal(seasonTab(id, false), id);
    assert.notEqual(seasonTab(id, true), id);
  }
  for (const id of ['kanban', 'logbook', 'agenda', 'students', 'discipline', 'competition', 'season_history']) assert.equal(seasonTab(id, true), id);
  assert.deepEqual(newCompetitionPlan({ generalSeason: true }).criteria, []);
  assert.ok(newCompetitionPlan().criteria.length);
}
