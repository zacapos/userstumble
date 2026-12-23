// Updates, crashes and starting twice. Nothing may be left half done.
import { S, base, cookie, page, post, go } from './helpers.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const { closeOldRuns, HOME, loadRun } = await import('../src/store.js'); const { serve } = await import('../src/server.js');
test('starting twice leaves the first one in charge', async () => { const two = await serve({ port: S.port }); assert.equal(two.already, true); assert.equal((await (await fetch(`http://127.0.0.1:${S.port}/api/ping`)).json()).ok, true); });
test('a test left over from a crash is closed', async () => { const { id } = await post('start', { url: base, goal: 'Look around', people: ['sam'] }); closeOldRuns(); assert.equal(loadRun(id).status, 'stopped'); });
test('a test of an app that is not running says so before it starts', async () => { post('wait', { agent: 'Someone', seconds: 5 }).catch(() => {}); await new Promise((k) => setTimeout(k, 200)); const r = await page('test', { url: 'http://localhost:9', goal: 'Look around', people: ['sam'] }); assert.equal(r.status, 400); assert.match(r.error, /Nothing answered at http:\/\/localhost:9/); });
test('damaged files never stop the page', async () => {
  for (const f of ['apps.json', 'people.json', 'permission.json']) fs.writeFileSync(path.join(HOME, f), '{ not json'); fs.mkdirSync(path.join(HOME, 'runs', 'broken-run'), { recursive: true }); fs.writeFileSync(path.join(HOME, 'runs', 'broken-run', 'run.json'), '{"id":"broken-run"}');
  const o = `http://localhost:${S.port}`; for (const u of ['/api/people', '/api/apps', '/api/runs', '/api/runs/broken-run']) { const r = await fetch(o + u, { headers: { cookie } }); assert.ok([200, 404].includes(r.status), `${u} answered ${r.status}: ${await r.text()}`); }
  for (const [f, v] of [['apps.json', '"text"'], ['people.json', '[]'], ['permission.json', 'null']]) fs.writeFileSync(path.join(HOME, f), v); for (const u of ['/api/people', '/api/apps']) assert.equal((await fetch(o + u, { headers: { cookie } })).status, 200, u);
  assert.equal((await page('app-add', { url: 'example.org' })).status, 200);
});
