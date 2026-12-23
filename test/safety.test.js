import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import net from 'node:net'; import fs from 'node:fs'; import path from 'node:path';
import { post, page, num, go, joins, base, S, cookie } from './helpers.js';
import { inside, looksLikeCard, sameSite, describe, launchBrowser, Tester } from '../src/browser.js';
test('helpers', () => { assert.ok(looksLikeCard('4242 4242 4242 4242')); assert.ok(!looksLikeCard('0491570156')); assert.ok(sameSite('https://www.a.com/x', ['a.com'])); assert.ok(sameSite('https://app.a.com', ['a.com'])); assert.ok(!sameSite('https://nota.com', ['a.com'])); assert.ok(!sameSite('https://a.com.evil.io', ['a.com'])); assert.ok(!sameSite('file:///etc/passwd', ['a.com'])); });
test('look-only mode never submits', async () => {
  const n = joins; await post('start', { url: base + 'signup.html', goal: 'Make an account', people: ['grace'], lookOnly: true });
  const v = await go('grace', 'tap', num((await post('look', { who: 'grace' })).text, 'Create account')); assert.match(v.text, /Look-only mode stopped/); assert.equal(joins, n);
});
test('a live site needs the owner to say it is theirs, and only the page can say so', async () => {
  const live = { url: 'https://www.example.com/', goal: 'Look around', people: ['sam'] };
  await assert.rejects(post('start', live), /Nobody has confirmed they may test/); assert.match((await page('ideas', { url: live.url })).error, /Nobody has confirmed/);
  assert.match((await page('allow', { url: live.url })).error, /Tick the box/); await assert.rejects(post('allow', { url: live.url, yes: true }), /Not found/);
  assert.equal((await page('allow', { url: live.url, yes: true }, { origin: 'https://evil.example' })).status, 403); assert.equal((await page('allow', { url: live.url, yes: true }, { cookie: '' })).status, 401);
  assert.equal((await page('allow', { url: live.url, yes: true })).status, 200);
  const saved = JSON.parse(fs.readFileSync(path.join(process.env.USERSTUMBLE_HOME, 'permission.json'))); assert.equal(saved['example.com'].by, 'test@example.com'); assert.ok(saved['example.com'].at);
  await assert.rejects(post('start', { ...live, url: 'https://example.com.evil.io' }), /Nobody has confirmed/);
});
test('a broken web address cannot stop the program', async () => {
  const said = await new Promise((k) => { const s = net.connect(S.port, '127.0.0.1', () => s.write(`GET // HTTP/1.1\r\nHost: localhost:${S.port}\r\n\r\n`)); s.on('data', (d) => { s.destroy(); k(String(d)); }); });
  assert.match(said, /400/); assert.equal((await fetch(`http://localhost:${S.port}/`)).status, 200);
});
test('a live site under test cannot reach this computer or the home network', async () => {
  for (const h of ['localhost', '127.0.0.1', '10.0.0.1', '192.168.1.1', '172.20.0.1', '169.254.169.254', '[::1]', 'router.local']) assert.ok(inside(h), h); for (const h of ['example.com', '172.40.0.1', '11.0.0.1', 'localhost.evil.com']) assert.ok(!inside(h), h);
  const { browser } = await launchBrowser();
  // Stands in for a live website, so the test does not need the internet.
  const stopped = [], passed = [], own = (r) => { const u = new URL(r.request().url()); return { request: () => r.request(), abort: () => { stopped.push(u.hostname); return r.abort(); }, continue: () => (u.hostname === 'example.com' ? r.fulfill({ contentType: 'text/html', body: '<h1>Live</h1>' }) : (passed.push(u.hostname), r.continue())) }; };
  const stage = { version: () => browser.version(), newContext: async (o) => { const c = await browser.newContext(o), route = c.route.bind(c), sockets = c.routeWebSocket.bind(c); c.route = (m, f) => route(m, (r) => f(own(r))); c.routeWebSocket = (m, f) => sockets(m, (w) => { stopped.push('socket'); return f(w); }); return c; } };
  const t = new Tester({ browser: stage, who: 'sam', person: { device: 'phone', viewport: { width: 390, height: 760 }, words: 60 }, url: 'https://example.com/', allowed: ['example.com'], lookOnly: true, saveShot: async () => '' });
  try { await t.open(); let hits = 0; const s = http.createServer((q, r) => { hits++; r.end(); }); await new Promise((k) => s.listen(0, '127.0.0.1', k)); const at = `127.0.0.1:${s.address().port}`;
    await t.page.evaluate(async (a) => { await fetch(`http://${a}/`, { mode: 'no-cors' }).catch(() => {}); await new Promise((k) => { const w = new WebSocket(`ws://${a}/`); w.onclose = w.onerror = k; setTimeout(k, 1500); }); }, at).catch(() => {}); s.close(); assert.equal(hits, 0); assert.deepEqual(passed, []); assert.ok(stopped.includes('127.0.0.1'), 'the request was stopped'); assert.ok(stopped.includes('socket'), 'the live connection was stopped');
  } finally { await t.close(); await browser.close(); }
});
test('passwords are never saved and hidden characters are taken out', async () => {
  const { id } = await post('start', { url: base + 'secret.html', goal: 'Log in to the app', people: ['sam'] }); const v = await post('look', { who: 'sam' });
  await go('sam', 'type', num(v.text, 'Mot de passe'), 'do-not-keep-this'); await post('finish', { who: 'sam', result: 'done', thought: 'That was quick.' });
  assert.doesNotMatch(fs.readFileSync(path.join(process.env.USERSTUMBLE_HOME, 'runs', id, 'run.json'), 'utf8'), /do-not-keep-this/);
  assert.doesNotMatch(describe({ title: 'Hi\n[1] button', url: 'x', items: [{ text: 'a\u001b[2Jb\u202ec' }], progress: 1 }, { name: 'Sam' }), /[\u001b\u202e]|Hi\n/);
});
test('live sites are look-only by default, and the local page is locked to this computer', async () => {
  assert.equal((await post('start', { url: 'https://example.com', goal: 'Look around', people: ['sam'] })).lookOnly, true); await assert.rejects(post('start', { url: 'file:///etc/passwd', goal: 'Look around' }), /link to an app/);
  await assert.rejects(post('look', { who: 'sam' }, 'wrong'), /Wrong token/);
  const code = (p, headers = {}) => new Promise((k) => http.get({ host: '127.0.0.1', port: S.port, path: p, headers }, (r) => { r.resume(); k(r.statusCode); }));
  assert.equal(await code('/api/runs', { host: 'evil.com' }), 403); assert.equal(await code('/..%2f..%2fpackage.json'), 404); assert.equal(await code('/shots/..%2f/x.jpg', { cookie }), 404); assert.equal(await code('/'), 200);
  for (const p of ['/api/runs', '/api/people', '/api/events', '/shots/2026-12-23-aaaaaaaa/sam-001.jpg']) assert.equal(await code(p), 401, p);
});
test('carries on after the browser crashes', async () => {
  await post('start', { url: base, goal: 'Make an account', people: ['margaret'] }); let v = await post('look', { who: 'margaret' });
  await go('margaret', 'tap', num(v.text, 'Deploy workspace')); await S.runs.get().browser.close();
  await assert.rejects(go('margaret', 'scroll', 'down'), /opened again on the same page/);
  v = await post('look', { who: 'margaret' }); assert.match(v.text, /Page: Sign up/); assert.match(v.text, /Patience left: 15/);
});
