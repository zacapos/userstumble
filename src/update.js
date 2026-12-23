// Keeps UserStumble up to date by itself. It asks GitHub for the newest finished version, installs it with npm,
// checks that it works, and puts the old one back if it does not. It never does this in the middle of a test.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { HOME, VERSION, readFile } from './store.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), BIN = path.join(ROOT, 'bin', 'userstumble.js'), SETTINGS = path.join(HOME, 'settings.json');
const RELEASES = 'https://github.com/zacapos/userstumble/releases';
// Updates have their own copy of the file, so they are not counted as new people. Our own automatic checks have one too.
const FILE = process.env.USERSTUMBLE_CHECK ? 'userstumble-check.tgz' : 'userstumble-update.tgz';
export const COMMAND = `npm install -g --allow-remote=root ${RELEASES}/latest/download/userstumble.tgz`;

const parts = (v) => String(v).split('.').map(Number);
export const newer = (a, b) => { const x = parts(a), y = parts(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
export const isOn = () => readFile(SETTINGS, {}).updates !== false;
export function turn(on) { fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.writeFileSync(SETTINGS, JSON.stringify({ ...readFile(SETTINGS, {}), updates: on }), { mode: 0o600 }); }

// Where npm put this copy, or null if it did not come from "npm install -g", such as a copy someone is working on.
export function installedIn(root = ROOT, win = process.platform === 'win32') {
  const modules = path.dirname(path.resolve(root)), above = path.dirname(modules); if (path.basename(modules) !== 'node_modules') return null;
  if (win) return fs.existsSync(path.join(above, 'userstumble.cmd')) ? above : null;
  return path.basename(above) === 'lib' ? path.dirname(above) : null;
}
export async function newest(get = fetch) {
  const r = await get(`${RELEASES}/latest`, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(15000) });
  return (r.headers.get('location') || '').match(/^https:\/\/github\.com\/zacapos\/userstumble\/releases\/tag\/v(\d+\.\d+\.\d+)$/)?.[1] || null;
}
function npm(prefix) {
  const node = path.dirname(process.execPath), at = ['bin', 'npm-cli.js'];
  const found = [path.join(prefix, 'lib', 'node_modules', 'npm', ...at), path.join(prefix, 'node_modules', 'npm', ...at), path.join(node, '..', 'lib', 'node_modules', 'npm', ...at), path.join(node, 'node_modules', 'npm', ...at)].find((f) => fs.existsSync(f));
  return found ? [process.execPath, [found]] : process.platform === 'win32' ? null : ['npm', []];
}
const run = (cmd, args) => new Promise((ok, no) => execFile(cmd, args, { cwd: HOME, timeout: 5 * 60e3, windowsHide: true }, (e, out, err) => (e ? no(new Error((err || e.message).trim().slice(-400))) : ok(out.trim()))));
const install = (prefix, v) => { const n = npm(prefix); if (!n) throw new Error('npm was not found'); return run(n[0], [...n[1], 'install', '-g', '--prefix', prefix, '--allow-remote=root', '--ignore-scripts', '--no-audit', '--no-fund', `${RELEASES}/download/v${v}/${FILE}`]); };
const works = async (v) => (await run(process.execPath, [BIN, '--version'])) === v && !!(await run(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'src', 'server.js')).href)}); console.log("ok")`]));

export class Updates {
  // idle says whether it is a quiet moment. restart swaps the running page for the new version.
  constructor({ idle, restart, log = console.log, does = {} }) { Object.assign(this, { idle, restart, log, does: { installedIn, newest, install, works, mayWrite: () => fs.accessSync(path.dirname(ROOT), fs.constants.W_OK), ...does }, busy: false, ready: null }); }
  // What to tell the owner's assistant when it could not update by itself.
  get note() { return this.ready ? `UserStumble ${this.ready} is out, but it could not update itself here. Run this first: ${COMMAND}\nThen carry on:\n\n` : ''; }
  async check() {
    const { does } = this; if (this.busy || !isOn()) return; const prefix = does.installedIn(); if (!prefix) return; let v = null;
    try {
      v = await does.newest(); if (!v || !newer(v, VERSION)) { this.ready = null; return; }
      if (!this.idle()) return 'later';
      this.busy = true; does.mayWrite(); await does.install(prefix, v);
      try { if (!(await does.works(v))) throw new Error('it did not start'); } catch (e) { await does.install(prefix, VERSION); throw e; }
      this.log(`Updated from ${VERSION} to ${v}.`); this.ready = null; await this.restart();
    } catch (e) { if (v) { this.ready = v; this.log(`Could not update to ${v}: ${e.message}`); } } finally { this.busy = false; }
  }
}
