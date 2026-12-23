import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawnSync } from 'node:child_process';
const BIN = path.join(import.meta.dirname, '../bin/userstumble.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'us-setup-'));
const run = (args, env = {}, node = []) => { const r = spawnSync(process.execPath, [...node, BIN, ...args], { encoding: 'utf8', env: { ...process.env, USERSTUMBLE_PORT: '4871', ...env } }); return { code: r.status, said: r.stdout + r.stderr }; };
test('an old Node gets a clear message', () => {
  const old = path.join(dir, 'old.cjs'); fs.writeFileSync(old, "Object.defineProperty(process, 'versions', { value: { ...process.versions, node: '18.20.0' } });");
  const r = run(['doctor'], {}, ['--require', old]); assert.equal(r.code, 1); assert.match(r.said, /needs Node 20 or newer.*18\.20\.0.*nodejs\.org/s);
});
test('being blocked from saving or from opening the page says what to do', () => {
  const file = path.join(dir, 'a-file'); fs.writeFileSync(file, ''); const a = run(['connect', '--no-open', '--wait', '2'], { USERSTUMBLE_HOME: path.join(file, 'home') });
  assert.equal(a.code, 1); assert.match(a.said, /could not save.*Ask the owner to allow/s);
});
test('the setup message works on new versions of npm, which refuse links unless told', () => {
  const s = fs.readFileSync(path.join(import.meta.dirname, '../README.md'), 'utf8'); assert.match(s, /npm install -g --allow-remote=root https:\/\/github\.com\/zacapos\/userstumble\/releases\/latest\/download\/userstumble\.tgz\r?\n/); assert.ok(!/npm install -g (?!--allow-remote=root)/.test(s));
});
test('the command is allowed to run', { skip: process.platform === 'win32' }, () => { assert.ok(fs.statSync(BIN).mode & 0o100); });
