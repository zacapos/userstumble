// UserStumble updates itself, but only when it is safe to.
import { S, base, page, post } from './helpers.js'; import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { newer, newest, installedIn, isOn, turn, Updates } = await import('../src/update.js');
test('it knows which version is newer', () => { for (const [a, b, yes] of [['1.0.1', '1.0.0', true], ['1.10.0', '1.9.9', true], ['2.0.0', '1.99.0', true], ['1.0.0', '1.0.0', false], ['1.0.0', '1.0.1', false]]) assert.equal(newer(a, b), yes, `${a} and ${b}`); });
test('it only believes the project on GitHub', async () => {
  const says = (location) => newest(async () => ({ headers: new Headers(location ? { location } : {}) }));
  assert.equal(await says('https://github.com/zacapos/userstumble/releases/tag/v1.2.3'), '1.2.3');
  for (const bad of ['https://evil.example/zacapos/userstumble/releases/tag/v9.9.9', 'https://github.com/someone/userstumble/releases/tag/v9.9.9', 'https://github.com/zacapos/userstumble/releases/tag/v9.9.9;x', null]) assert.equal(await says(bad), null, String(bad));
});
test('a copy someone is working on is left alone', () => {
  assert.equal(installedIn(), null); assert.equal(installedIn('/usr/local/lib/node_modules/userstumble', false), path.resolve('/usr/local')); assert.equal(installedIn('/home/me/project/node_modules/userstumble', false), null);
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'us-win-')); assert.equal(installedIn(path.join(d, 'node_modules', 'userstumble'), true), null); fs.writeFileSync(path.join(d, 'userstumble.cmd'), ''); assert.equal(installedIn(path.join(d, 'node_modules', 'userstumble'), true), d);
});
test('it can be turned off', () => { assert.equal(isOn(), true); turn(false); assert.equal(isOn(), false); turn(true); assert.equal(isOn(), true); });
test('an assistant is told what to run when it could not update by itself', () => { const u = new Updates({}); assert.equal(u.note, ''); u.ready = '9.9.9'; assert.match(u.note, /9\.9\.9 is out.*npm install -g/s); });
test('a waiting assistant is asked to come back when the page swaps itself', async () => { const w = post('wait', { agent: 'Codex', seconds: 30 }); await new Promise((r) => setTimeout(r, 80)); S.jobs.restarting(); const r = await w; assert.equal(r.again && r.restarting, true); });
test('a good update goes in, a broken one is undone, and nothing happens during a test', async () => {
  const { VERSION } = await import('../src/store.js'), go = async (o = {}, idle = true) => {
    const did = [], u = new Updates({ idle: () => idle, restart: async () => did.push('restart'), log: () => {}, does: { installedIn: () => '/x', newest: async () => '99.0.0', mayWrite: () => {}, install: async (_, v) => { did.push(v); }, works: async () => true, ...o } });
    const said = await u.check(); return { did, said, note: u.note, busy: u.busy };
  };
  assert.deepEqual((await go()).did, ['99.0.0', 'restart']);
  for (const works of [async () => false, async () => { throw new Error('crashed'); }]) { const r = await go({ works }); assert.deepEqual(r.did, ['99.0.0', VERSION]); assert.match(r.note, /99\.0\.0 is out/); assert.equal(r.busy, false); }
  assert.deepEqual([(await go({}, false)).did, (await go({}, false)).said], [[], 'later']);
  const locked = await go({ mayWrite: () => { throw new Error('EACCES'); } }); assert.deepEqual(locked.did, []); assert.match(locked.note, /Run this first/);
  const offline = await go({ newest: async () => { throw new Error('fetch failed'); } }); assert.deepEqual([offline.did, offline.note], [[], '']);
  assert.deepEqual((await go({ newest: async () => VERSION })).did, []); turn(false); assert.deepEqual((await go()).did, []); turn(true);
});
