import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { Runs, loadRun } from './runs.js'; import { everyone, addPerson, removePerson, DEFAULTS, MOST } from './people.js'; import { Jobs, answers } from './jobs.js'; import { AGAIN, TELL } from './brief.js'; import { ideas } from './ideas.js';
import { HOME, HOME_ID, RUNS, VERSION, closeOldRuns, SERVER_FILE, addApp, appUrl, listApps, listRuns, removeApp, allow, validId } from './store.js';
import { Updates, installedIn, isOn } from './update.js'; import { spawn } from 'node:child_process';
import { auth, whoIs, hasUsers, anyoneReady, NEEDS_LOGIN } from './accounts.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), WEB = path.join(ROOT, 'web'), COOKIE = 'userstumble_session';
const TYPES = { '.md': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const BASE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY', 'Cross-Origin-Opener-Policy': 'same-origin', 'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'", 'Cross-Origin-Resource-Policy': 'same-origin' };

const body = async (req) => { let b = ''; for await (const c of req) { b += c; if (b.length > 1e5) throw new Error('Too long'); } return JSON.parse(b || '{}'); };

export async function serve({ port = Number(process.env.USERSTUMBLE_PORT) || 4747, idleMs = 7 * 24 * 3600e3 } = {}) {
  fs.mkdirSync(RUNS, { recursive: true, mode: 0o700 });
  const token = crypto.randomBytes(24).toString('hex'), watchers = new Set(); let last = Date.now(), greeted = false, used = 0;
  const tell = (o) => { for (const w of watchers) w.write(`data: ${JSON.stringify(o)}\n\n`); }, address = () => `http://localhost:${server.address().port}`;
  const runs = new Runs((id) => tell({ run: id })), jobs = new Jobs(runs, address, () => tell({ agent: jobs.status }));
  const api = { start: (b) => {
    if (!anyoneReady()) throw new Error(`Nobody has signed up on this computer yet. Ask the person you are helping to open http://localhost:${server.address().port} and make an account, then run this again. They must do it themselves, because they have to agree to the terms.`);
    notNow(); return runs.start(b);
  }, wait: async (b, res) => { greeted = true; const r = await jobs.wait(b, res); return r.restarting ? r : { ...r, text: updates.note + r.text }; }, ready: (b) => { notNow(); return jobs.ready(b); }, look: (b) => runs.look(b), act: (b) => runs.act(b), finish: (b) => runs.finish(b), local: async (b) => { await answers(appUrl(b.url)); return runs.local(b); }, problem: (b) => runs.problem(b), report: async (b) => { const r = await runs.report(b); jobs.finished(); return { ...r, next: `${TELL}\n${AGAIN}` }; }, stop: async () => { setTimeout(shutdown, 50); return { text: 'Stopped.' }; } };
  // What the page itself may do, for someone who is logged in.
  const page = { test: (b) => { notNow(); return jobs.test(b); }, stop: (b) => jobs.stop(b), disagree: (b) => runs.disagree(b), allow, ideas, 'app-add': addApp, 'app-remove': removeApp, 'person-add': addPerson, 'person-remove': removePerson };
  const json = (res, code, o) => { res.writeHead(code, { ...BASE, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
  const file = (res, f, cache) => fs.readFile(f, (e, d) => { if (e) return json(res, 404, { error: 'Not found' }); res.writeHead(200, { ...BASE, 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': cache }); res.end(d); });

  const answer = async (req, res) => {
    // Only answer to this computer's own address, so other websites cannot reach in.
    const p = server.address()?.port;
    if (![`localhost:${p}`, `127.0.0.1:${p}`].includes(req.headers.host)) return json(res, 403, { error: 'Wrong address' });
    if (!URL.canParse(req.url, `http://${req.headers.host}`)) return json(res, 400, { error: 'Bad address' });
    const url = new URL(req.url, `http://${req.headers.host}`), parts = url.pathname.split('/').filter(Boolean);
    const session = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
    try {
      const me = whoIs(session);
      if (req.method === 'POST') {
        last = Date.now();
        if (parts[0] === 'api' && ['auth', 'do'].includes(parts[1])) {
          used = Date.now();
          // Only this page may do these, never another website open in the same browser.
          if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 403, { error: 'Not allowed' });
          if (parts[1] === 'do') { if (!me || me.mustAgree) return json(res, 401, { error: 'Log in first.' }); jobs.active = Date.now(); const f = Object.hasOwn(page, parts[2]) && page[parts[2]]; return f ? json(res, 200, await f(await body(req), me)) : json(res, 404, { error: 'Not found' }); }
          const fn = Object.hasOwn(auth, parts[2]) && auth[parts[2]]; if (!fn) return json(res, 404, { error: 'Not found' });
          if (NEEDS_LOGIN.includes(parts[2]) && !me) return json(res, 401, { error: 'Log in first.' });
          const r = await fn(await body(req), me, session);
          if (r) res.setHeader('Set-Cookie', `${COOKIE}=${r.token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${r.token ? 30 * 86400 : 0}`);
          return json(res, 200, { ok: true });
        }
        if (req.headers['x-userstumble-token'] !== token) return json(res, 403, { error: 'Wrong token' });
        const fn = parts[0] === 'api' && Object.hasOwn(api, parts[1]) && api[parts[1]]; if (!fn) return json(res, 404, { error: 'Not found' });
        jobs.seen(['look', 'act', 'finish', 'local'].includes(parts[1])); return json(res, 200, await fn(await body(req), res));
      }
      if (req.method !== 'GET') return json(res, 405, { error: 'Not allowed' });
      if (url.pathname === '/api/session') return json(res, 200, { signedUp: hasUsers(), user: me && { name: me.name, email: me.email, mustAgree: me.mustAgree } });
      if (url.pathname === '/api/ping') return json(res, 200, { ok: true, greeted: greeted || !!jobs.agent, version: VERSION, home: HOME_ID, busy: runs.live.size > 0 });
      if (['/legal/terms', '/legal/privacy'].includes(url.pathname)) return file(res, path.join(ROOT, 'legal', parts[1].toUpperCase() + '.md'), 'no-cache');
      if (['api', 'shots'].includes(parts[0]) && (!me || me.mustAgree)) return json(res, 401, { error: 'Log in first.' });
      if (parts[0] === 'api') {
        if (parts[1] === 'people') return json(res, 200, { version: VERSION, updates: isOn() && !!installedIn(), defaults: DEFAULTS, most: MOST, people: Object.fromEntries(Object.entries(everyone()).map(([k, v]) => [k, { name: v.name, age: v.age, label: v.label, short: v.short, device: v.device, viewport: v.viewport, color: v.color, own: v.own }])) });
        if (parts[1] === 'agent') return json(res, 200, { agent: jobs.status });
        if (parts[1] === 'runs' && !parts[2]) return json(res, 200, listRuns());
        if (parts[1] === 'apps') return json(res, 200, listApps());
        if (parts[1] === 'runs') { const r = loadRun(parts[2]); if (r) for (const t of Object.values(r.testers)) for (const s of t.steps) delete s.seen; return r ? json(res, 200, r) : json(res, 404, { error: 'That test is not on this computer.' }); }
        if (parts[1] === 'events') {
          res.writeHead(200, { ...BASE, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' }); res.write(': hello\n\n'); watchers.add(res);
          const beat = setInterval(() => res.write(': beat\n\n'), 20000); req.on('close', () => { clearInterval(beat); watchers.delete(res); }); return;
        }
        return json(res, 404, { error: 'Not found' });
      }
      if (parts[0] === 'shots') return validId(parts[1]) && /^[a-z]+-\d{3}\.jpg$/.test(parts[2] || '') ? file(res, path.join(RUNS, parts[1], parts[2]), 'private, max-age=86400') : json(res, 404, { error: 'Not found' });
      const f = path.normalize(path.join(WEB, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname)));
      return f.startsWith(WEB + path.sep) ? file(res, f, 'no-cache') : json(res, 404, { error: 'Not found' });
    } catch (e) { return json(res, e.code >= 400 ? e.code : 400, { error: e.message, details: e.details }); }
  };
  // Nothing that is asked of it may ever stop the whole program.
  const server = http.createServer((req, res) => answer(req, res).catch(() => res.destroy()));
  let closing = false;
  async function shutdown(after) { if (closing) return; closing = true; clearInterval(timer); clearInterval(pulse); clearTimeout(soon); try { if (JSON.parse(fs.readFileSync(SERVER_FILE)).pid === process.pid) fs.unlinkSync(SERVER_FILE); } catch {} await runs.closeAll().catch(() => {}); for (const w of watchers) w.end(); server.close(); server.closeAllConnections?.(); if (typeof after === 'function') after(); if (!process.env.USERSTUMBLE_IN_TEST) process.exit(0); }
  let shown = null; const pulse = setInterval(() => { const n = jobs.status?.name || null; if (n !== shown) { shown = n; tell({ agent: jobs.status }); } }, 10000);
  const timer = setInterval(() => { if (!watchers.size && Date.now() - last > idleMs) shutdown(); }, 60000);
  // Updates wait for a quiet moment: nothing being tested, and nobody pressing anything on the page.
  const updates = new Updates({ idle: () => !runs.live.size && !jobs.queue.length && !jobs.agent?.working && Date.now() - used > 60e3, restart: async () => {
    if (runs.live.size) return; jobs.restarting(); await new Promise((r) => setTimeout(r, 200)); const at = server.address().port, log = fs.openSync(path.join(HOME, 'server.log'), 'a', 0o600);
    await shutdown(() => spawn(process.execPath, [path.join(ROOT, 'bin', 'userstumble.js'), 'serve', '--port', String(at)], { cwd: HOME, detached: true, windowsHide: true, stdio: ['ignore', log, log] }).unref());
  } });
  const notNow = () => { if (updates.busy) throw new Error('UserStumble is updating itself. Try again in a minute.'); };
  let soon; const look = async () => { const r = await updates.check(); if (!closing) { soon = setTimeout(look, r === 'later' ? 5 * 60e3 : 6 * 3600e3); soon.unref(); } };
  const listen = (n) => new Promise((ok, no) => { server.once('error', no); server.listen(n, '127.0.0.1', () => { server.off('error', no); ok(); }); });
  try { await listen(port); } catch (e) { if (e.code !== 'EADDRINUSE') throw e;
    // Two commands at once can both try to start it. The second one leaves it to the first.
    const there = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(2000) }).then((r) => r.json()).catch(() => null);
    if (there?.home === HOME_ID) { clearInterval(timer); clearInterval(pulse); return { already: true, port }; }
    await listen(0);
  }
  closeOldRuns();
  const info = { pid: process.pid, port: server.address().port, token };
  fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.writeFileSync(SERVER_FILE, JSON.stringify(info), { mode: 0o600 });
  if (!process.env.USERSTUMBLE_IN_TEST) { process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown); soon = setTimeout(look, 3000); }
  return { ...info, shutdown, runs, jobs };
}
