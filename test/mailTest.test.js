import assert from 'node:assert/strict';
import { handleMailTest } from '../server/management/mailTest.js';
import { seasonTab } from '../src/utils/workspaceNavigation.js';
import { newCompetitionPlan } from '../src/utils/competition.js';

export async function runMailTestTests() {
  const origin = 'https://team.example.test';
  const route = origin + '/api/team-management/mail-test';
  const id = crypto.randomUUID();
  const email = 'coach@example.test';
  const calls = [];
  async function invoke({ method = 'POST', local = false, role = 'admin', headers = {}, recipient = email, localKey, status = 200, env = { EMAIL_API_KEY: 'private-test-key' } } = {}) {
    const request = new Request(route, { method, headers: { Authorization: 'Bearer fixture', Origin: origin, 'X-NewGears-Mail-Test': '1', 'Content-Type': 'application/json', ...headers },
      ...(method === 'POST' ? { body: JSON.stringify({ recipient, requestId: id, localKey, subject: 'ignored', text: 'ignored' }) } : {}) });
    const result = await handleMailTest(request, env, {
      local, identify: async () => { assert.equal(local, false); return { role, email }; },
      fetcher: async (url, options) => { calls.push({ url, key: options.headers['Idempotency-Key'], payload: JSON.parse(options.body) }); return Response.json({ id: 'provider-receipt' }, { status }); },
    });
    assert.equal(result.headers.get('Cache-Control'), 'private, no-store');
    return [result.status, await result.json()];
  }
  assert.deepEqual(await invoke({ method: 'GET', local: true, env: {} }), [200, { configured: false, recipient: '', local: true }]);
  assert.deepEqual(await invoke({ method: 'GET' }), [200, { configured: true, recipient: email, local: false }]);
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
  assert.equal((await invoke({ status: 403 }))[0], 502);
  assert.equal((await invoke({ status: 429 }))[0], 429);
  for (const id of ['rounds', 'rubrics', 'sprint', 'strategy', 'mission', 'evaluations']) {
    assert.equal(seasonTab(id, false), id);
    assert.notEqual(seasonTab(id, true), id);
  }
  for (const id of ['kanban', 'logbook', 'agenda', 'students', 'discipline', 'competition', 'season_history']) assert.equal(seasonTab(id, true), id);
  assert.deepEqual(newCompetitionPlan({ generalSeason: true }).criteria, []);
  assert.ok(newCompetitionPlan().criteria.length);
}
