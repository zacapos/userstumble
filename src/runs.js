import path from 'node:path'; import fs from 'node:fs'; import crypto from 'node:crypto';
import { DEFAULTS, MOST, SEVERITY, person } from './people.js';
import { launchBrowser, Tester, describe } from './browser.js'; import { carryOn, decided } from './brief.js';
import { appUrl, checkMayTest, LOCAL, RUNS, saveRun, loadRun, settled } from './store.js';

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
  info(L) { return { id: L.run.id, who: L.who, lookOnly: L.run.lookOnly, people: L.run.people, url: L.run.url, goal: L.run.goal, wall: L.run.wall && this.wayOn(L, L.run.wall), decided: this.left(L).length ? '' : decided(settled(L.run)) }; }
  left(L) { return L.run.people.filter((p) => !L.run.testers[p].result); }
  wayOn(L, { who, robot }) { return carryOn({ who, name: L.who[who].name, robot, url: L.run.url, local: LOCAL.test(new URL(L.run.url).hostname) }); }

  async tester(L, who) {
    this.known(L, who);
    if (!L.browser.isConnected()) { console.log(new Date().toISOString(), 'The browser closed unexpectedly. Starting it again.'); L.browser = (await launchBrowser()).browser; }
    const now = L.testers[who];
    if (now) { if (now.browser !== L.browser || now.lost) { const was = now.screen && now.signature(); await now.reopen(L.browser); now.lost = false; now.moved = true;
      // What they had typed on this page is gone, which is not their fault, so typing it again costs them nothing.
      const r = L.run.testers[who]; let n = 0; while (r.steps[r.steps.length - 1 - n]?.url === now.screen.url && ['type', 'choose'].includes(r.steps[r.steps.length - 1 - n].action)) n++;
      if (n) { r.patience += n; now.note('The browser was opened again, so anything typed on this page is gone. Type it again. It is not a problem with the app.'); }
      // Some apps start again a step or two back. That is not their fault either.
      else if (was && was !== now.signature() && r.steps.length) { r.patience++; now.note('The browser was opened again, and the app went back a little. Do that part again. It is not a problem with the app.'); } } return now; }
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
    delete L.run.wall; const t = await this.tester(L, who);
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
  async finish({ run, who, result, thought, why }) {
    const L = this.get(run); this.known(L, who); const r = L.run.testers[who];
    if (!r?.steps.length && !L.testers[who]) throw new Error(`${L.who[who].name} has not looked at the app yet.`);
    if (r.result) throw new Error(`${L.who[who].name} has already finished.`);
    if (!['done', 'gave-up', 'blocked'].includes(result)) throw new Error('The result must be done, gave-up or blocked.');
    if (result === 'blocked' && !L.testers[who]?.robot) throw new Error('Blocked is only for a robot check, and none was seen. Use done or gave-up.');
    thought = need(thought, 'Their last thought (--thought)', 5, 400);
    // Nobody is sent home by a robot check until a copy on this computer has been tried, or there is a reason it cannot be.
    if (result === 'blocked') { if (why) L.run.stuck = need(why, 'The reason (--why)', 15, 300); if (!L.run.stuck) { L.run.wall = { who, robot: L.testers[who].robot, at: Date.now() }; this.save(L); return { hold: true, text: this.wayOn(L, L.run.wall), waiting: [who] }; } delete L.run.wall; }
    const t = L.testers[who], shot = t.screen.shot; // no browser needed to finish
    r.steps.push({ n: r.steps.length + 1, action: result, label: '', thought, shot, after: shot, url: t.screen.url, notes: [], at: Date.now(), seen: seenOn(t.screen) });
    r.result = result; if (result === 'blocked') r.robot = t.robot; r.status = 'finished'; this.collect(L, who); await t.close(); this.save(L);
    const waiting = this.left(L), no = waiting.length ? '' : decided(settled(L.run));
    return { text: `${L.who[who].name} ${{ done: 'got there', 'gave-up': 'gave up', blocked: 'was stopped by a robot check' }[result]} after ${r.steps.length - 1} actions.${no ? `\n\n${no}\n` : ''}`, waiting };
  }
  // The app is running on this computer, so the same people carry on there.
  async local({ run, url }) {
    const L = this.get(run), u = appUrl(url); if (!LOCAL.test(u.hostname)) throw new Error('The copy has to be running on this computer, with an address like http://localhost:3000');
    const met = L.run.wall || L.run.stuck || Object.values(L.testers).some((t) => t.robot); if (!met) throw new Error('This is only for when a robot check has stopped someone. Carry on with the test.');
    if (!L.browser.isConnected()) L.browser = (await launchBrowser()).browser;
    if (!LOCAL.test(new URL(L.run.url).hostname)) L.run.copyOf ||= L.run.url;
    Object.assign(L.run, { url: u.href, lookOnly: false }); const back = [];
    for (const who of L.run.people) {
      const t = L.testers[who], r = L.run.testers[who]; if (!t || (r.result && r.result !== 'blocked')) continue;
      if (r.result) { r.steps.pop(); r.result = null; r.status = 'testing'; delete r.robot; }
      // What they did on the page that stopped them has to be done again, which is not their fault.
      const at = t.screen?.url; for (let n = r.steps.length; n && r.steps[n - 1].url === at; n--) r.patience++;
      t.browser = L.browser; await t.move(u.href); back.push(who);
    }
    delete L.run.wall; delete L.run.stuck; this.save(L); const next = back[0] || L.run.people.find((p) => !L.run.testers[p].result);
    return { text: 'Everyone carries on in the copy on this computer. Leave it running until the test is finished.', next };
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
  // The owner can say, on the page, that something is not a problem. It is left out of the fixes, and later tests are told.
  disagree({ run, n, no }) {
    const r = loadRun(run), p = Number.isInteger(n) && r?.problems[n - 1]; if (!p) throw new Error('That problem is not on this computer.');
    if (this.live.has(r.id)) throw new Error('Wait for this test to finish first.');
    if (no === true) p.no = true; else delete p.no;
    saveRun(r); const f = path.join(RUNS, r.id, 'report.md'); if (fs.existsSync(f)) fs.writeFileSync(f, markdown(r)); this.emit(r.id); return {};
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
  if (run.copyOf) o.push(`Finished in a copy on this computer (${run.url}), where the robot check has a test mode.`, ''); if (run.stuck) o.push(`Why it could not carry on in a copy: ${run.stuck}`, '');
  o.push('## Top problems', ''); const top = run.problems.filter((p) => !p.no), no = run.problems.filter((p) => p.no); if (!top.length) o.push(no.length ? 'None left.' : 'None found.', '');
  top.forEach((p, i) => o.push(`### ${i + 1}. ${p.title}`, '', `*${SEVERITY[p.severity]}. Seen by: ${run.who[p.who].name}, step ${p.step}, on ${p.url}*`, '', p.story, '', `**Fix:** ${p.fix}`, ''));
  if (no.length) o.push('## The owner does not agree with', '', ...no.map((p) => `- ${p.title}`), '');
  if (run.found.length) o.push('## Found automatically', '', ...run.found.map((f) => `- ${f.kind}: ${f.text} (${f.page})`), '');
  o.push('*These testers are AI. They are good at catching confusing steps, but they do not replace trying your app with real people.*', '');
  return o.join('\n');
}
