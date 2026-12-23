// A slow AI can leave the browser open for minutes. It has to still be there. Skipped unless LONG=1, because it takes over a minute.
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { launchBrowser, Tester } from '../src/browser.js'; import { PEOPLE } from '../src/people.js';
test('the browser stays open for as long as a slow AI needs', { skip: !process.env.LONG, timeout: 120000 }, async () => {
  const app = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Hi</title><label>Name <input></label>'); }); await new Promise((k) => app.listen(0, '127.0.0.1', k)); const url = `http://localhost:${app.address().port}/`;
  const { browser, name } = await launchBrowser(), t = new Tester({ browser, who: 'sam', person: PEOPLE.sam, url, allowed: [new URL(url).host], lookOnly: false, saveShot: async () => '' }), born = Date.now(); let died = 0; browser.on('disconnected', () => (died = died || (Date.now() - born) / 1000));
  try { await t.open(); await t.act('type', 1, 'Still here'); await new Promise((k) => setTimeout(k, 75000)); assert.equal(died, 0, `${name} closed by itself after ${died} seconds`); await t.look(); assert.equal(t.screen.items.find((i) => i.id === 1).value, 'Still here'); }
  finally { await t.close(); await browser.close().catch(() => {}); app.close(); app.closeAllConnections(); }
});
