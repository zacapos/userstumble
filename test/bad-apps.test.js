// Apps misbehave. The people have to cope, and say plainly what happened.
import test, { after, before } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { launchBrowser, Tester } from '../src/browser.js'; import { PEOPLE } from '../src/people.js';
const page = (b) => `<!doctype html><title>App</title><meta name=viewport content="width=device-width">${b}`; let app, url, browser;
const PAGES = {
  '/': '<h1>Home</h1><a target=_blank href=/next>New tab</a><button onclick="window.open(\'/next\')">Pop up</button><a target=_blank href="http://example.com/">Away</a><a href=/file>Get file</a><a href=/loopback>Same place</a>',
  '/steps': '<h1></h1><button onclick="go(1)">Next</button><script>function go(n) { sessionStorage.step = +(sessionStorage.step || 1) + n; document.querySelector("h1").textContent = "Step " + sessionStorage.step; } go(0);</script>',
  '/next': '<h1>Next page</h1>', '/form': '<input aria-label=Name><a href=/next>Leave</a><script>onbeforeunload = (e) => { e.preventDefault(); return "x"; }</script>',
};
before(async () => {
  app = http.createServer((q, r) => {
    r.setHeader('content-type', 'text/html'); const p = q.url;
    if (p === '/away') { r.writeHead(302, { location: 'http://203.0.113.1/' }); return r.end(); }
    if (p === '/round') { r.writeHead(302, { location: '/round' }); return r.end(); }
    if (p === '/loopback') { r.writeHead(302, { location: `http://127.0.0.1:${app.address().port}/next` }); return r.end(); }
    if (p === '/file') { r.setHeader('content-disposition', 'attachment; filename=a.csv'); return r.end('a,b'); }
    r.end(page(PAGES[p] || ''));
  });
  await new Promise((k) => app.listen(0, k)); url = `http://localhost:${app.address().port}`; ({ browser } = await launchBrowser());
});
after(async () => { await browser.close().catch(() => {}); app.close(); app.closeAllConnections(); });
const visit = async (path, f, who = 'sam') => { const t = new Tester({ browser, who, person: PEOPLE[who], url: url + path, allowed: [new URL(url).host], lookOnly: false, saveShot: async () => '' }); try { await t.open(); return await f?.(t); } finally { await t.close(); } };
const press = (t, name) => t.act('tap', t.screen.items.find((i) => i.name === name).id);

test('links that open a new tab are followed', async () => { for (const who of ['sam', 'grace']) for (const name of ['New tab', 'Pop up']) await visit('/', async (t) => { await press(t, name); assert.match(t.screen.url, /\/next$/, `${who}: ${name}`); assert.ok(t.takeNotes().includes('It opened in a new tab.')); }, who); });
test('a new tab for another website is not opened', () => visit('/', async (t) => { await press(t, 'Away'); assert.equal(new URL(t.screen.url).pathname, '/'); assert.match(t.takeNotes().join(), /goes to another website \(example\.com\)/); }));
test('localhost and 127.0.0.1 are the same app', () => visit('/', async (t) => { await press(t, 'Same place'); assert.match(t.screen.url, /127\.0\.0\.1:\d+\/next$/); }));
test('a download is explained, not blamed on the app', () => visit('/', async (t) => { await press(t, 'Get file'); assert.match(t.takeNotes().join(), /started to download/); }));
test('"leave this page?" does not trap anyone', () => visit('/form', async (t) => { await t.act('type', 1, 'x'); await press(t, 'Leave'); assert.match(t.screen.url, /\/next$/); }));
test('an app that sends people elsewhere, or in circles, says so', async () => { await assert.rejects(visit('/away'), /sends people to 203\.0\.113\.1/); await assert.rejects(visit('/round'), /round in circles/); });

test('people keep their place when the browser itself closes', async () => {
  const mine = (await launchBrowser()).browser, t = new Tester({ browser: mine, who: 'sam', person: PEOPLE.sam, url: url + '/steps', allowed: [new URL(url).host], lookOnly: false, saveShot: async () => '' }), says = () => t.screen.items.map((i) => i.text).join();
  try { await t.open(); await press(t, 'Next'); await press(t, 'Next'); assert.match(says(), /Step 3/); await t.reopen(mine); assert.match(says(), /Step 3/); } finally { await t.close(); await mine.close(); }
});
