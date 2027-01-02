// The owner can say that something is not a problem. It stays out of the fixes, and the next test is told.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { post, page, base, cookie, S } from './helpers.js'; import { loadRun, RUNS } from '../src/store.js'; import { launchBrowser } from '../src/browser.js';
const TITLE = 'The questions are too far down', KEEP = 'The first button is hard to find', told = /does not agree that they are problems[\s\S]*The questions are too far down/;
const quit = (who) => post('finish', { who, result: 'gave-up', thought: 'I could not find the questions.' });
const problem = (title) => post('problem', { who: 'sam', step: 1, title, story: 'I had a question and had to scroll for ages before I found where the answers were.', fix: `Fix for: ${title}. Move it to the top of the page so people see it.` });
async function run(titles, url = base) { const r = await post('start', { url, goal: 'Ask a question', people: ['sam', 'leo'] }); await post('look', { who: 'sam' }); const first = await quit('sam'); await post('look', { who: 'leo' }); const last = await quit('leo'); for (const t of titles) await problem(t); await post('report', { summary: 'Both of them left without an answer.' }); return { id: r.id, first: first.text, last: last.text }; }

test('a problem the owner does not agree with is left out, remembered, and can be put back', async () => {
  const a = await run([TITLE, KEEP]), report = () => fs.readFileSync(path.join(RUNS, a.id, 'report.md'), 'utf8'); assert.doesNotMatch(a.last, /does not agree/);
  assert.equal((await page('disagree', { run: a.id, n: 1, no: true })).status, 200); assert.equal(loadRun(a.id).problems[0].no, true);
  assert.match(report(), /does not agree with\n\n- The questions are too far down/); assert.doesNotMatch(report(), /Fix for: The questions/); assert.match(report(), /Fix for: The first button/);
  const b = await run([]); assert.match(b.last, told); assert.doesNotMatch(b.last, /first button/); assert.doesNotMatch(b.first, /does not agree/, 'nobody hears about it while they are still playing');
  const other = await run([], base.replace('localhost', '127.0.0.1')); assert.doesNotMatch(other.last, /does not agree/, 'another app is not told');
  await page('disagree', { run: a.id, n: 1, no: false }); assert.equal(loadRun(a.id).problems[0].no, undefined); assert.match(report(), /Fix for: The questions/); assert.doesNotMatch((await run([])).last, /does not agree/);
  for (const bad of [{ n: 9 }, { n: '1' }, { n: 0 }, { run: '../../x' }]) assert.equal((await page('disagree', { run: a.id, n: 1, no: true, ...bad })).status, 400); assert.equal((await page('disagree', { run: a.id, n: 1, no: true }, { cookie: '' })).status, 401);
});
test('the button on the page leaves it out of the copied fixes', async () => {
  const { id } = await run([TITLE, KEEP]), { browser } = await launchBrowser();
  try {
    const at = `http://localhost:${S.port}`, [name, value] = cookie.split('='), c = await browser.newContext({ viewport: { width: 1200, height: 800 } }); await c.addCookies([{ name, value, url: at }]);
    const p = await c.newPage(), pic = (n) => process.env.SHOTS && p.waitForTimeout(500).then(() => p.screenshot({ path: path.join(process.env.SHOTS, `${n}.png`), fullPage: true })); await p.addInitScript(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; });
    const fixes = async () => { await p.goto(`${at}/#/test/${id}/end`); await p.reload(); await p.getByRole('button', { name: 'Copy the fixes' }).click(); await p.getByText('Copied. Paste it').waitFor(); return p.evaluate(() => window.copied); };
    assert.match(await fixes(), /questions are too far down[\s\S]*first button/); await p.goto(`${at}/#/test/${id}/1`); await pic('no-1'); await p.getByRole('button', { name: 'I don\u2019t agree' }).click(); await p.getByText('left out of the fixes. Your AI').waitFor(); await pic('no-2');
    const now = await fixes(); assert.doesNotMatch(now, /questions are too far down/); assert.match(now, /1\. The first button/); await p.reload(); await p.getByText('Left out', { exact: true }).waitFor(); await pic('no-3');
    await p.goto(`${at}/#/test/${id}/1`); await p.getByRole('button', { name: 'Put it back' }).click(); await p.getByRole('button', { name: 'I don\u2019t agree' }).waitFor(); assert.match(await fixes(), /questions are too far down/);
  } finally { await browser.close(); }
});
