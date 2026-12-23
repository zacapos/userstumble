import path from 'node:path'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { DEFAULTS, MOST, SEVERITY, person } from './people.js';
import { launchBrowser, Tester, describe } from './browser.js';
import { appUrl, checkMayTest, LOCAL, RUNS, saveRun, loadRun } from './store.js';

const need = (v, what, min, max) => {
  const s = String(v ?? '').trim();
  if (s.length < min) throw new Error(`${what} is missing or too short (at least ${min} characters).`);
  if (s.length > max) throw new Error(`${what} is too long (${s.length} characters, the most is ${max}). Say it like a person would, in fewer words.`);
  return s;
};

const seenOn = (screen) => screen.items.map((i) => ({ t: (i.text || i.name || '').slice(0, 160), r: i.r })).filter((x) => x.t);

export class Runs {
  constructor(emit = () => {}) { this.emit = emit; this.live = new Map(); this.latest = null; }
  get(id) { const L = this.live.get(id || this.latest); if (!L) throw new Error(this.stopped ? 'The owner stopped this test. Run userstumble connect to wait for the next one.' : 'No test is running. Run userstumble connect to wait for one.'); return L; }
  save(L) { saveRun(L.run); this.emit(L.run.id); }

  async start({ url, goal, people, allowForms, lookOnly }) {
    const u = appUrl(url); checkMayTest(u);
    goal = need(goal, 'The goal', 4, 300);
    people = [...new Set(people?.length ? people : DEFAULTS)]; const who = Object.fromEntries(people.map((p) => [p, person(p)])); if (people.length > MOST) throw new Error(`Pick up to ${MOST} people at a time.`);
    for (const L of this.live.values()) await this.close(L, 'stopped');
    // Live websites are look-only unless the owner says otherwise. Local apps can be used fully.
    const look = lookOnly ?? (!allowForms && !LOCAL.test(u.hostname));
    const id = new Date().toISOString().slice(0, 10) + '-' + crypto.randomBytes(4).toString('hex');
    const { browser, name } = await launchBrowser();
    const run = { id, url: u.href, goal, lookOnly: look, browser: name, createdAt: Date.now(), status: 'running', people, who: Object.fromEntries(people.map((p) => { const { name, age, label, device, viewport, color } = who[p]; return [p, { name, age, label, device, viewport, color }]; })), summary: '', problems: [], found: [], testers: {} };
    for (const p of people) run.testers[p] = { status: 'waiting', result: null, patience: who[p].patience, steps: [], firstShot: null };
    const L = { run, browser, who, testers: {} };
    this.live.set(id, L); this.latest = id; this.stopped = false; this.save(L); return this.info(L);
  }
  known(L, who) { if (!Object.hasOwn(L.who, who || '')) throw new Error(`"${who}" is not in this test. In it: ${L.run.people.join(', ')}.`); }
  info(L) { return { id: L.run.id, who: L.who, lookOnly: L.run.lookOnly, people: L.run.people, url: L.run.url, goal: L.run.goal }; }

  async tester(L, who) {
    this.known(L, who);
    if (!L.browser.isConnected()) { console.log(new Date().toISOString(), 'The browser closed unexpectedly. Starting it again.'); L.browser = (await launchBrowser()).browser; }
    const now = L.testers[who];
    if (now) { if (now.browser !== L.browser) { await now.reopen(L.browser); now.moved = true;
      // What they had typed on this page is gone, which is not their fault, so typing it again costs them nothing.
      const r = L.run.testers[who]; let n = 0; while (r.steps[r.steps.length - 1 - n]?.url === now.screen.url && ['type', 'choose'].includes(r.steps[r.steps.length - 1 - n].action)) n++;
      if (n) { r.patience += n; now.note('The browser was opened again, so anything typed on this page is gone. Type it again. It is not a problem with the app.'); } } return now; }
    const dir = path.join(RUNS, L.run.id);
    const t = new Tester({ browser: L.browser, who, person: L.who[who], url: L.run.url, allowed: [new URL(L.run.url).host], lookOnly: L.run.lookOnly,
      saveShot: async (w, n, buf) => { const f = `${w}-${String(n).padStart(3, '0')}.jpg`; await fs.promises.writeFile(path.join(dir, f), buf); return f; } });
    try { const s = await t.open(); L.testers[who] = t; delete L.run.trouble; const r = L.run.testers[who]; r.status = 'testing'; r.firstShot = s.shot; this.collect(L, who); this.save(L); return t; }
    catch (e) { await t.close(); if (/^Could not open/.test(e.message)) { L.run.trouble = e.message; this.save(L); } throw e; }
  }
  collect(L, who) {
    for (const f of L.testers[who].found.values()) { const old = L.run.found.find((x) => x.kind === f.kind && x.text === f.text); if (!old) L.run.found.push({ ...f, who: [who] }); else if (!old.who.includes(who)) old.who.push(who); }
  }
  view(L, who, t) {
    const r = L.run.testers[who], notes = t.takeNotes();
    return { text: [describe(t.screen, L.who[who]), ...notes.map((n) => 'Note: ' + n), r.patience > 0 ? `Patience left: ${r.patience} more action${r.patience > 1 ? 's' : ''}.` : `${L.who[who].name} has run out of patience. Finish now with the result gave-up, or done if the goal really was reached.`].join('\n'), shot: path.join(RUNS, L.run.id, t.screen.shot), notes };
  }
  async look({ run, who }) {
    const L = this.get(run); if (L.run.testers[who]?.result) throw new Error(`${L.who[who].name} has already finished.`);
    const fresh = !L.testers[who]; const t = await this.tester(L, who); t.moved = false; if (!fresh) await t.look();
    return this.view(L, who, t);
  }
  async act({ run, who, action, target, text, thought }) {
    const L = this.get(run); this.known(L, who); const r = L.run.testers[who];
    if (r?.result) throw new Error(`${L.who[who].name} has already finished.`);
    thought = need(thought, 'What they are thinking (--thought)', 5, 300);
    const t = await this.tester(L, who);
    if (r.patience <= 0) throw new Error(`${L.who[who].name} has run out of patience and can only finish now.`);
    if (t.moved) { t.moved = false; throw new Error('The browser closed by itself and was opened again on the same page. Look again, then carry on.'); }
    if (t.busy) throw new Error('Still doing the last thing. Wait for it to finish.');
    t.busy = true;
    try {
      const shot = t.screen.shot, url = t.screen.url, seen = seenOn(t.screen);
      const did = await t.act(action, target, text).catch((e) => { throw L.browser.isConnected() ? e : new Error('The browser closed by itself. Look again and it will open on the same page, then carry on.'); });
      r.patience--; const v = this.view(L, who, t);
      r.steps.push({ n: r.steps.length + 1, action, label: did.label, text: action === 'type' && !did.secret ? String(text).slice(0, 80) : undefined, tap: did.tap, thought, shot, after: t.screen.shot, url, notes: v.notes, at: Date.now(), seen });
      this.collect(L, who); this.save(L); return { step: r.steps.length, ...v };
    } finally { t.busy = false; }
  }
  async finish({ run, who, result, thought }) {
    const L = this.get(run); this.known(L, who); const r = L.run.testers[who];
    if (!r?.steps.length && !L.testers[who]) throw new Error(`${L.who[who].name} has not looked at the app yet.`);
    if (r.result) throw new Error(`${L.who[who].name} has already finished.`);
    if (!['done', 'gave-up', 'blocked'].includes(result)) throw new Error('The result must be done, gave-up or blocked.');
    if (result === 'blocked' && !L.testers[who]?.robot) throw new Error('Blocked is only for a robot check, and none was seen. Use done or gave-up.');
    thought = need(thought, 'Their last thought (--thought)', 5, 400);
    const t = L.testers[who], shot = t.screen.shot; // no browser needed to finish
    r.steps.push({ n: r.steps.length + 1, action: result, label: '', thought, shot, after: shot, url: t.screen.url, notes: [], at: Date.now(), seen: seenOn(t.screen) });
    r.result = result; if (result === 'blocked') r.robot = t.robot; r.status = 'finished'; this.collect(L, who); await t.close(); this.save(L);
    return { text: `${L.who[who].name} ${{ done: 'got there', 'gave-up': 'gave up', blocked: 'was stopped by a robot check' }[result]} after ${r.steps.length - 1} actions.`, waiting: L.run.people.filter((p) => !L.run.testers[p].result) };
  }
  problem({ run, title, story, fix, who, step, circle, severity = 'slows' }) {
    const L = this.get(run); if (L.run.problems.length >= 3) throw new Error('Only the top 3 problems count, and there are already 3. Pick the three that matter most.');
    this.known(L, who); const s = L.run.testers[who]?.steps[Number(step) - 1];
    if (!s) throw new Error(`Say where it happened: --who and --step must point to something that really happened. ${L.who[who].name} has ${L.run.testers[who]?.steps.length || 0} steps.`);
    if (!Object.hasOwn(SEVERITY, severity)) throw new Error(`Severity must be one of: ${Object.keys(SEVERITY).join(', ')}.`);
    let box = s.tap;
    if (circle) { const want = String(circle).toLowerCase().replace(/\s+/g, ' ').trim(); box = s.seen.filter((x) => x.t.toLowerCase().includes(want)).sort((a, b) => a.t.length - b.t.length)[0]?.r; if (!box) throw new Error(`"${circle}" was not on the screen at step ${s.n}. On that screen: ${s.seen.slice(0, 25).map((x) => `"${x.t.slice(0, 50)}"`).join(', ')}`); }
    const p = { severity, title: need(title, 'The title', 6, 90), story: need(story, 'The story', 40, 500), fix: need(fix, 'The fix', 30, 1200), who, step: s.n, shot: s.shot, box, url: s.url };
    L.run.problems.push(p); this.save(L); return { text: `Saved problem ${L.run.problems.length} of 3: ${p.title}` };
  }
  async report({ run, summary, good }) {
    const L = this.get(run); const left = L.run.people.filter((p) => !L.run.testers[p].result);
    if (left.length) throw new Error(`Still testing: ${left.map((p) => L.who[p].name).join(', ')}. Finish them first.`);
    L.run.summary = need(summary, 'The summary', 20, 500); if (good) L.run.good = need(good, 'What worked', 5, 300);
    await this.close(L, 'finished'); fs.writeFileSync(path.join(RUNS, L.run.id, 'report.md'), markdown(L.run)); return { text: 'The report is ready.', id: L.run.id, file: path.join(RUNS, L.run.id, 'report.md') };
  }
  async close(L, status) { await Promise.all(Object.values(L.testers).map((t) => t.close())); await Promise.race([L.browser.close().catch(() => {}), new Promise((k) => setTimeout(k, 5000))]); L.run.status = status; this.save(L); this.live.delete(L.run.id); if (this.latest === L.run.id) this.latest = null; }
  async stop({ run }) { const L = this.live.get(run); if (L) { await this.close(L, 'stopped'); this.stopped = true; } return {}; }
  async closeAll() { for (const L of [...this.live.values()]) await this.close(L, 'stopped'); }
}
export { loadRun };

export function markdown(run) {
  const o = [`# UserStumble report`, '', `**App:** ${run.url}  `, `**Goal:** ${run.goal}`, '', run.summary, ''];
  if (run.good) o.push(`**What worked:** ${run.good}`, '');
  o.push('## Who got there', '', ...run.people.map((p) => { const t = run.testers[p]; return `- ${run.who[p].name}: ${t.result === 'done' ? 'reached the goal' : t.result === 'gave-up' ? 'gave up' : t.result === 'blocked' ? 'was stopped by a robot check' : 'did not finish'} after ${t.steps.filter((s) => !['done', 'gave-up', 'blocked'].includes(s.action)).length} actions`; }), '');
  o.push('## Top problems', ''); if (!run.problems.length) o.push('None found.', '');
  run.problems.forEach((p, i) => o.push(`### ${i + 1}. ${p.title}`, '', `*${SEVERITY[p.severity]}. Seen by: ${run.who[p.who].name}, step ${p.step}, on ${p.url}*`, '', p.story, '', `**Fix:** ${p.fix}`, ''));
  if (run.found.length) o.push('## Found automatically', '', ...run.found.map((f) => `- ${f.kind}: ${f.text} (${f.page})`), '');
  o.push('*These testers are AI. They are good at catching confusing steps, but they do not replace trying your app with real people.*', '');
  return o.join('\n');
}
