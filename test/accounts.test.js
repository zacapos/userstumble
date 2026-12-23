import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
process.env.NO_ACCOUNT = '1';
const H = await import('./helpers.js'), { post, browser } = H; const { resetCode } = await import('../src/accounts.js');
const me = { name: 'Pat', email: 'Pat@Example.com', password: 'long-enough-pw', agree: true };
const see = async (cookie) => (await fetch(`http://localhost:${H.S.port}/api/runs`, { headers: { cookie } })).status;
test('nothing starts until someone signs up and agrees', async () => {
  await assert.rejects(post('start', { url: H.base, goal: 'Make an account' }), /Nobody has signed up/);
  for (const agree of [undefined, false, 'yes']) assert.match((await browser('signup', { ...me, agree })).error, /agree to the terms/);
  assert.match((await browser('signup', { ...me, password: 'short' })).error, /at least 10/); assert.match((await browser('signup', { ...me, email: 'nope' })).error, /email/);
  assert.equal((await browser('signup', me, { origin: 'https://evil.com' })).status, 403);
  const r = await browser('signup', me); assert.equal(r.status, 200); assert.match(r.flags, /HttpOnly; SameSite=Strict/); assert.equal(await see(r.cookie), 200); assert.equal(await see('userstumble_session=guess'), 401);
  assert.match((await browser('signup', me)).error, /already an account/);
  const f = path.join(process.env.USERSTUMBLE_HOME, 'accounts.json'), saved = fs.readFileSync(f, 'utf8'); assert.doesNotMatch(saved, /long-enough-pw/); assert.ok(!saved.includes(r.cookie.split('=')[1])); if (process.platform !== 'win32') assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  assert.equal((await browser('logout', {}, { cookie: r.cookie })).status, 200); assert.equal(await see(r.cookie), 401);
});
test('log in, reset, agree again, delete', async () => {
  let r = await browser('login', { email: 'pat@example.com', password: me.password }); assert.equal(r.status, 200);
  const code = resetCode('pat@example.com'); assert.equal((await browser('reset', { code: 'a'.repeat(48), password: 'another-long-one' })).status, 400);
  const n = await browser('reset', { code, password: 'another-long-one' }); assert.equal(n.status, 200); assert.equal(await see(r.cookie), 401); assert.equal((await browser('reset', { code, password: 'another-long-one' })).status, 400);
  const f = path.join(process.env.USERSTUMBLE_HOME, 'accounts.json'), d = JSON.parse(fs.readFileSync(f)); d.users[0].agreed.version = 0; fs.writeFileSync(f, JSON.stringify(d));
  assert.equal(await see(n.cookie), 401); assert.equal((await browser('agree', { agree: false }, { cookie: n.cookie })).status, 400); await browser('agree', { agree: true }, { cookie: n.cookie }); assert.equal(await see(n.cookie), 200);
  assert.equal((await browser('remove', { password: 'wrong' }, { cookie: n.cookie })).status, 401); assert.equal((await browser('remove', { password: 'another-long-one' }, { cookie: n.cookie })).status, 200); assert.equal(await see(n.cookie), 401);
});
test('guessing passwords gets slowed down', async () => { let last; for (let i = 0; i < 6; i++) last = await browser('login', { email: 'pat@example.com', password: 'guess-number-' + i }); assert.equal(last.status, 429); });
