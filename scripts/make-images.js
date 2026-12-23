// Makes the pictures in the README from the real page, using the made-up app in docs/demo.
// Run: node scripts/make-images.js
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http';
process.env.USERSTUMBLE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'userstumble-pics-')); process.env.USERSTUMBLE_IN_TEST = '1';
const ROOT = path.join(import.meta.dirname, '..'), OUT = path.join(ROOT, 'docs/images'), DEMO = path.join(ROOT, 'docs/demo');
const { serve } = await import('../src/server.js'), { launchBrowser } = await import('../src/browser.js');
const app = http.createServer((q, r) => { const f = path.join(DEMO, path.basename(q.url === '/' ? 'index.html' : q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); });
await new Promise((k) => app.listen(0, '127.0.0.1', k)); const S = await serve({ port: 0 }), O = `http://localhost:${S.port}`;
const call = async (name, body) => { const r = await fetch(`${O}/api/${name}`, { method: 'POST', headers: { 'x-userstumble-token': S.token }, body: JSON.stringify(body) }), j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
const press = async (who, words, thought) => { const t = (await call('look', { who })).text, n = t.match(new RegExp(`\\[(\\d+)\\] [a-z ]+"${words}`))[1]; await call('act', { who, action: 'tap', target: n, thought }); };

const { browser } = await launchBrowser(), ctx = await browser.newContext({ viewport: { width: 1200, height: 760 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), page = await ctx.newPage();
await page.goto(O); await page.evaluate(() => fetch('/api/auth/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Demo', email: 'demo@example.com', password: 'only-for-pictures', agree: true }) }));
call('wait', { agent: 'Your AI', seconds: 60 });
const shot = async (name) => { for (const theme of ['light', 'dark']) { await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme); await page.waitForTimeout(250); await page.screenshot({ path: path.join(OUT, `${name}-${theme}.jpg`), type: 'jpeg', quality: 86 }); } };
await page.goto(O); await page.reload(); await page.fill('.write', `localhost:${app.address().port}`); await page.keyboard.press('Enter'); await page.waitForTimeout(400); await page.fill('.write', 'Add your first plant'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
await page.evaluate(() => document.activeElement.blur()); await page.setViewportSize({ width: 1200, height: 850 }); await shot('1-pick'); await page.setViewportSize({ width: 1200, height: 760 }); await page.click('.go'); await page.waitForURL(/test\//); const id = page.url().split('/').pop();

await press('margaret', 'Create workspace', 'It says workspace. I haven\'t got a workspace, dear, I\'m retired.'); await page.waitForTimeout(600); await shot('2-watch');
await call('finish', { who: 'margaret', result: 'gave-up', thought: 'Card number? I only came about a fern.' });
await press('sam', 'Create workspace', 'Only button here, so sure.'); await call('finish', { who: 'sam', result: 'gave-up', thought: 'My card, before I\'ve seen one plant? Nah.' });
await press('grace', 'Prices', 'What does it cost?'); await call('finish', { who: 'grace', result: 'done', thought: 'Six a month, billed yearly. At least I know.' });
await call('problem', { who: 'margaret', step: 1, severity: 'stops', circle: 'Create workspace', title: 'Nobody knows "Create workspace" adds a plant', story: 'I came to add my fern. The only button said Create workspace, and I haven\'t got a workspace, dear, I\'m retired.', fix: 'Change the button on the home page from Create workspace to Add your first plant.' });
await call('problem', { who: 'sam', step: 2, severity: 'stops', circle: 'Card number', title: 'It asks for a card before showing one plant', story: 'It wanted my card and I had not even seen a plant yet, so I left.', fix: 'Remove the card number box from the first page. Ask for payment later.' });
await call('report', { summary: 'Two of three people left before adding a plant. Nobody knew what a workspace was.', good: 'The prices were easy to find.' });
await page.goto(`${O}/#/test/${id}/1`); await page.reload(); await page.waitForTimeout(700); await shot('3-fix');
await page.goto(`${O}/#/test/${id}/end`); await page.reload(); await page.waitForTimeout(700); await shot('4-report');

// The big picture at the top, in the same style as the page.
const pic = `/shots/${id}/margaret-001.jpg`, run = await page.evaluate((u) => fetch(u).then((r) => r.json()), `/api/runs/${id}`), b = run.problems[0].box;
for (const theme of ['light', 'dark']) {
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.evaluate(({ theme, pic, b }) => {
    document.documentElement.dataset.theme = theme; document.body.className = 'p-margaret'; const css = (e, o) => Object.entries(o).forEach(([k, v]) => e.style.setProperty(k, v));
    const make = (tag, text, o, into) => { const e = document.createElement(tag); if (text) e.textContent = text; css(e, o); into?.append(e); return e; };
    const logo = document.querySelector('.brand')?.cloneNode(true) || window.logo; window.logo = logo; document.body.replaceChildren(); css(document.body, { display: 'grid', 'grid-template-columns': '1fr 470px', height: '640px', overflow: 'hidden' });
    const left = make('div', '', { padding: '44px 0 44px 60px', display: 'flex', 'flex-direction': 'column', 'justify-content': 'space-between' }, document.body); left.append(logo);
    const h = make('h1', '', { 'font-size': '78px', 'line-height': '.98', 'letter-spacing': '-.045em', 'font-weight': '700' }, left); h.append('AI people try your app. See where they ');
    const w = make('span', 'get stuck', { position: 'relative', color: 'var(--red)', 'white-space': 'nowrap' }, h); h.append('.');
    make('p', 'Then get the fix. Free, on your own computer.', { 'font-size': '25px', color: 'var(--grey)' }, left);
    const right = make('div', '', { position: 'relative', background: 'var(--wash)', 'border-left': '1px solid var(--rule)' }, document.body), frame = make('div', '', { position: 'absolute', left: '64px', top: '56px', width: '342px', height: '666px' }, right);
    const i = make('img', '', { width: '100%', height: '100%', 'box-shadow': '0 0 0 1px var(--rule)' }, frame); i.src = pic;
    const ring = (into, o, halo) => { const n = 'http://www.w3.org/2000/svg', s = document.createElementNS(n, 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); css(s, { position: 'absolute', overflow: 'visible', ...o }); for (const [c, wd] of [...(halo ? [['#fff', 13]] : []), ['#e5383b', 6]]) { const p = document.createElementNS(n, 'path'); p.setAttribute('d', 'M66 7C41 0 9 15 5 46c-4 31 23 50 52 47 30-3 43-27 37-53C88 13 60 1 30 13'); css(p, { fill: 'none', stroke: c, 'stroke-width': wd, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }); s.append(p); } into.append(s); };
    ring(frame, { left: `calc(${b[0] * 100}% - 22px)`, top: `calc(${b[1] * 100}% - 20px)`, width: `calc(${b[2] * 100}% + 44px)`, height: `calc(${b[3] * 100}% + 40px)` }, true);
  }, { theme, pic, b });
  await page.waitForTimeout(400); await page.screenshot({ path: path.join(OUT, `top-${theme}.jpg`), type: 'jpeg', quality: 88 });
}
await browser.close(); await S.shutdown(); app.close(); app.closeAllConnections(); fs.rmSync(process.env.USERSTUMBLE_HOME, { recursive: true }); console.log(fs.readdirSync(OUT).map((f) => `${f} ${Math.round(fs.statSync(path.join(OUT, f)).size / 1024)}KB`).join('\n')); process.exit(0);
