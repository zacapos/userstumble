// Apps that freeze or stop altogether while someone is using them.
import test, { after, before } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { launchBrowser, Tester } from '../src/browser.js'; import { PEOPLE } from '../src/people.js';
let app, url, browser; const page = (b) => `<!doctype html><title>App</title><meta name=viewport content="width=device-width">${b}`;
before(async () => { app = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(page('<button onclick="for(;;);">Freeze</button>')); }); await new Promise((k) => app.listen(0, k)); url = `http://localhost:${app.address().port}`; ({ browser } = await launchBrowser()); });
after(async () => { await browser.close().catch(() => {}); app.close(); app.closeAllConnections(); });
const visit = async (path, f) => { const t = new Tester({ browser, who: 'sam', person: PEOPLE.sam, url: url + path, allowed: [new URL(url).host], lookOnly: false, saveShot: async () => '' }); try { await t.open(); return await f(t); } finally { await t.close(); } };
const press = (t, name) => t.act('tap', t.screen.items.find((i) => i.name === name).id);
test('a frozen page is opened again and reported', () => visit('/freeze', async (t) => { await press(t, 'Freeze'); assert.match(t.takeNotes().join(), /froze/); assert.ok([...t.found.values()].some((f) => /froze/.test(f.text))); }));
test('an app that stops halfway is explained', async () => {
  const s = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(page('<a href=/next>Go</a>')); }); await new Promise((k) => s.listen(0, k)); const u = `http://localhost:${s.address().port}/`;
  const t = new Tester({ browser, who: 'sam', person: PEOPLE.sam, url: u, allowed: [new URL(u).host], lookOnly: false, saveShot: async () => '' });
  try { await t.open(); s.close(); s.closeAllConnections(); await press(t, 'Go'); assert.match(t.takeNotes().join(), /did not answer/); } finally { await t.close(); }
});
test('a slow computer is not blamed on the app', async () => {
  const later = (ms) => new Promise((k) => setTimeout(k, ms, 'here')), pretend = (ms) => new Tester({ browser: { newContext: async () => { await later(ms); return { newPage: async () => ({ evaluate: async () => 1 }), close: async () => {} }; } }, url });
  assert.equal(await pretend(1600).answer(later(3500), 300), 'here'); await assert.rejects(pretend(0).answer(later(3500), 300), /froze/);
});
