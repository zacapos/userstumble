import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto';
export const HOME = process.env.USERSTUMBLE_HOME || path.join(os.homedir(), '.userstumble');
export const RUNS = path.join(HOME, 'runs'); export const SERVER_FILE = path.join(HOME, 'server.json');
export const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version;
// Tells two copies of UserStumble with different folders apart, without saying where the folder is.
export const HOME_ID = crypto.createHash('sha256').update(path.resolve(HOME)).digest('hex').slice(0, 16);
// Reads one of the saved files. A damaged one is put aside, never overwritten, and the program carries on without it.
export function readFile(file, empty) {
  let raw; try { raw = fs.readFileSync(file, 'utf8'); } catch { return empty; }
  try { const v = JSON.parse(raw); if (v && typeof v === 'object' && Array.isArray(v) === Array.isArray(empty)) return v; } catch { /* put aside below */ }
  try { fs.renameSync(file, `${file}.damaged-${Date.now()}`); } catch { /* still there, still ignored */ } return empty;
}
export const validId = (id) => /^[a-z0-9-]{6,40}$/.test(id || '');
export function saveRun(run) {
  const d = path.join(RUNS, run.id); fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  const f = path.join(d, 'run.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(run, null, 1), { mode: 0o600 }); fs.renameSync(f + '.tmp', f);
}
export function loadRun(id) { if (!validId(id)) return null; try { const r = JSON.parse(fs.readFileSync(path.join(RUNS, id, 'run.json'), 'utf8')); return r.id === id && URL.canParse(r.url) && Array.isArray(r.people) && Array.isArray(r.problems) && Array.isArray(r.found) && r.people.every((p) => Array.isArray(r.testers[p].steps)) ? r : null; } catch { return null; } }
export function listRuns() {
  let ids = []; try { ids = fs.readdirSync(RUNS); } catch { return []; }
  return ids.map(loadRun).filter(Boolean).sort((a, b) => b.createdAt - a.createdAt)
    .map((r) => ({ id: r.id, url: r.url, copyOf: r.copyOf, goal: r.goal, status: r.status, createdAt: r.createdAt, people: r.people, problems: r.problems.length, cover: r.people.map((w) => ({ who: w, shot: r.testers[w].firstShot })).find((c) => c.shot) || null, results: Object.fromEntries(r.people.map((p) => [p, r.testers[p].result])) }));
}

// Problems the owner did not agree with, from every test of the same app, newest first.
export function settled(run) {
  const host = (r) => hostOf(r.copyOf || r.url), seen = new Map();
  for (const { id } of listRuns().filter((r) => host(r) === host(run))) for (const p of loadRun(id)?.problems || []) if (p.no && !seen.has(p.title)) seen.set(p.title, { title: p.title, page: URL.canParse(p.url) ? new URL(p.url).pathname : '' });
  return [...seen.values()].slice(0, 20);
}

// A test cannot outlive the program that was running it, so any left over from a crash or a restart is over.
export function closeOldRuns() { for (const { id, status } of listRuns()) if (status === 'running') saveRun({ ...loadRun(id), status: 'stopped' }); }

export const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|.*\.localhost|.*\.test)$/i;
// Turns what someone typed into a link, or says what is wrong with it.
export function appUrl(v) {
  const raw = String(v || '').trim(), bad = () => { throw new Error('That does not look like a link to an app.'); }; let u;
  try { u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : (/^(localhost|127\.)/.test(raw) ? 'http://' : 'https://') + raw); } catch { bad(); }
  return /^https?:$/.test(u.protocol) && /^(localhost|\[.*\]|.*\..+)$/.test(u.hostname) ? u : bad();
}

// The owner's apps: ones they added, plus any they have tested. Tests of a copy on this computer belong to the app they came from.
const APPS = path.join(HOME, 'apps.json'), saved = () => readFile(APPS, []).filter((u) => URL.canParse(u));
const keep = (list) => { fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.writeFileSync(APPS + '.tmp', JSON.stringify(list, null, 1), { mode: 0o600 }); fs.renameSync(APPS + '.tmp', APPS); };
const hostOf = (u) => new URL(u).host.replace(/^www\./, '');

// A live app can only be tested once someone has ticked, on the page, that it is theirs or they have permission. An AI cannot do this for them.
const PERMISSION = path.join(HOME, 'permission.json'), permitted = () => readFile(PERMISSION, {});
export const mayTest = (u) => LOCAL.test(u.hostname) || Object.hasOwn(permitted(), hostOf(u.href));
export async function allow({ url, yes }, me) {
  if (yes !== true) throw new Error('Tick the box first. Only test apps you own or have permission to test.');
  const u = appUrl(url); fs.writeFileSync(PERMISSION + '.tmp', JSON.stringify({ ...permitted(), [hostOf(u.href)]: { at: new Date().toISOString(), by: me.email } }, null, 1), { mode: 0o600 }); fs.renameSync(PERMISSION + '.tmp', PERMISSION); return {};
}
export function checkMayTest(u) { if (!mayTest(u)) throw new Error(`Nobody has confirmed they may test ${u.host}. The owner has to open their UserStumble page, start a test there and tick the box that says so. Never do this for them.`); }
export function listApps() {
  const apps = new Map(saved().map((u) => [hostOf(u), { host: hostOf(u), url: u, scans: [] }]));
  for (const r of listRuns()) { const url = r.copyOf || r.url, host = hostOf(url); if (!apps.has(host)) apps.set(host, { host, url, scans: [] }); if (r.status !== 'stopped') apps.get(host).scans.push({ id: r.id, goal: r.goal, status: r.status, createdAt: r.createdAt, copy: !!r.copyOf, got: Object.values(r.results).filter((x) => x === 'done').length, people: r.people.length }); }
  return [...apps.values()].filter((a) => a.scans.length || saved().some((u) => hostOf(u) === a.host)).map((a) => ({ ...a, ok: mayTest(new URL(a.url)) })).sort((a, b) => (b.scans[0]?.createdAt || Infinity) - (a.scans[0]?.createdAt || Infinity) || a.host.localeCompare(b.host));
}
export async function addApp({ url }) { const u = appUrl(url), list = saved(); if (listApps().some((a) => a.host === hostOf(u.href))) throw new Error('That app is already in your list.'); if (list.length >= 50) throw new Error('That is a lot of apps. Remove one first.'); keep([...list, u.href]); return {}; }
export async function removeApp({ host }) { keep(saved().filter((u) => hostOf(u) !== host)); return {}; }
