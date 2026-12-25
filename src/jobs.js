// Lets the page hand tests to the owner's own AI agent. The agent runs "connect", which waits here until the owner presses a button.
// UserStumble never starts an agent or sees its login. It only answers a command the agent chose to run.
import { LOCAL, appUrl, checkMayTest, loadRun, saveRun } from './store.js'; import { everyone } from './people.js'; import { testText } from './brief.js';
const QUIET = Number(process.env.USERSTUMBLE_QUIET_MS) || 60 * 60e3;

// Is anything there at all? Any answer will do, even an error page or a home-made certificate, because the browser looks properly next.
export const answers = (u) => fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000) }).then((r) => { r.body?.cancel().catch(() => {}); }).catch((e) => { if (!/CERT|SSL|TLS|SELF_SIGNED|SIGNATURE/.test(e.cause?.code || '')) throw new Error(`Nothing answered at ${u.href}. Check the app is running, then try again.`); });

export class Jobs {
  constructor(runs, address, emit) { Object.assign(this, { runs, address, emit, queue: [], agent: null, waiter: null, active: Date.now() }); }
  // Waiting agents check in every few minutes, working ones with every step.
  get status() { const a = this.agent; return a && Date.now() - a.seen < (this.waiter ? 11 : a.working ? (this.runs.live.get(this.runs.latest)?.run.wall ? 30 : 5) : 1) * 60e3 ? { name: a.name, working: a.working } : null; }
  seen(playing) { if (!this.agent && playing && this.runs.live.size) { this.agent = { name: 'Your AI', seen: Date.now(), working: true }; this.emit(); } if (this.agent) this.agent.seen = Date.now(); }
  give(job) { this.active = Date.now(); this.queue.push(job); this.next(); this.emit(); }
  next() { if (!this.waiter || !this.queue.length) return; const w = this.waiter, j = this.queue.shift(); this.waiter = null; this.agent.working = true; this.seen(); w.done({ text: (j.again ? 'This test has already begun, so carry on from here. Skip anyone who has finished.\n\n' : '') + testText({ ...j, address: this.address() }) }); this.emit(); }

  wait({ agent, seconds, more }, res) {
    const was = this.agent?.name; this.waiter?.done({ text: 'Another AI agent has connected, so this one can stop.' });
    this.agent = { name: String(agent || was || 'Your AI').replace(/[^\p{L}\p{N} .+-]/gu, '').slice(0, 30) || 'Your AI', seen: Date.now(), working: false };
    const secs = Math.min(Math.max(Number(seconds) || 90, 1), 590);
    return new Promise((ok) => {
      const w = { done: (r) => { clearTimeout(t); if (this.waiter === w) this.waiter = null; this.seen(); ok(r); } };
      const t = setTimeout(() => {
        // A long wait in the background costs the agent nothing, so only its last check can end it.
        const quiet = !more && Date.now() - this.active > QUIET; if (quiet) this.agent = null;
        w.done({ again: !quiet, text: quiet ? 'Nothing has happened for a while, so stop waiting. Tell the owner: "I have stopped waiting. Say \'connect UserStumble\' when you want another test."' : 'Nothing to do yet. Run the same command again to keep waiting. Do not tell the owner anything, they know you are waiting.' }); this.emit();
      }, secs * 1000);
      res?.on('close', () => { if (this.waiter === w) { clearTimeout(t); this.waiter = null; this.agent = null; this.emit(); } });
      // An agent that comes back halfway gets its unfinished test again.
      const L = !this.queue.length && this.runs.live.get(this.runs.latest); if (L) this.queue.push({ ...this.runs.info(L), again: true });
      this.waiter = w; this.next(); this.emit();
    });
  }

  // From the page.
  async test(b) { if (!this.status) throw new Error('No AI is connected yet.'); const u = appUrl(b.url); checkMayTest(u); await answers(u); this.queue = []; const r = await this.runs.start(b); this.give(r); return { id: r.id }; }
  async stop(b) { this.queue = this.queue.filter((j) => j.id !== b.run); return this.runs.stop(b); }

  // From whichever assistant has the code: the app is running on this computer, so send the same people back in.
  async ready({ test, url }) {
    const old = loadRun(test); if (!old) throw new Error('That test is not on this computer. Check the --test value.');
    const u = appUrl(url); if (!LOCAL.test(u.hostname)) throw new Error('The app has to be running on this computer, with an address like http://localhost:3000');
    if (this.runs.live.size) throw new Error('Another test is running. Wait for it to finish, then run this again.');
    await answers(u);
    const all = everyone(), r = await this.runs.start({ url: u.href, goal: old.goal, people: old.people.filter((p) => Object.hasOwn(all, p)) });
    const live = this.runs.live.get(r.id).run; live.copyOf = old.copyOf || old.url; saveRun(live); old.next = r.id; saveRun(old); this.runs.emit(old.id);
    this.queue = []; if (this.status) this.give(r);
    return { text: `UserStumble is testing it now. Keep the app running until the test has finished. Tell the owner to watch their UserStumble page${this.status ? '' : ', and to connect their AI there first'}.` };
  }
  // The page is about to swap itself for a newer version, so ask the agent to come back in a moment.
  restarting() { this.waiter?.done({ again: true, restarting: true, text: 'UserStumble is updating itself. Run the same command again.' }); }
  finished() { if (this.agent) this.agent.working = false; this.active = Date.now(); this.emit(); }
}
