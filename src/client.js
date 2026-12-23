import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import { HOME, SERVER_FILE, VERSION } from './store.js'; import { newer } from './update.js';
const BIN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'userstumble.js');
// Many assistants run commands in a sandbox, which is the usual reason for these.
const BLOCKED = 'If you are an AI assistant, your sandbox is probably blocking this. Ask the owner to allow userstumble commands to run outside it, then try again.';
const read = () => { try { return JSON.parse(fs.readFileSync(SERVER_FILE, 'utf8')); } catch { return null; } };
export const address = (s) => `http://localhost:${s.port}`;
export async function running() {
  const s = read(); if (!s) return null;
  try { const r = await fetch(`http://127.0.0.1:${s.port}/api/ping`, { signal: AbortSignal.timeout(2000) }); return r.ok ? { ...s, ...(await r.json()) } : null; } catch { return null; }
}
export async function ensure() {
  let s = await running();
  // After an update, the old version may still be running. Swap it for the new one, unless it is in the middle of a test.
  if (s && newer(VERSION, s.version) && !s.busy) { await call('stop').catch(() => {}); for (let i = 0; i < 60 && (await running()); i++) await new Promise((r) => setTimeout(r, 100)); s = await running(); }
  if (s) return s;
  let log; try { fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); log = fs.openSync(path.join(HOME, 'server.log'), 'w', 0o600); }
  catch (e) { throw new Error(`UserStumble could not save to ${HOME} (${e.code}). ${BLOCKED}`); }
  spawn(process.execPath, [BIN, 'serve'], { detached: true, stdio: ['ignore', log, log] }).unref();
  for (let i = 0; i < 50; i++) { await new Promise((r) => setTimeout(r, 150)); if ((s = await running())) return s; }
  let why = ''; try { why = fs.readFileSync(path.join(HOME, 'server.log'), 'utf8').trim().split('\n').filter((l) => /error|problem/i.test(l))[0] || ''; } catch { /* nothing written */ }
  throw new Error(`The page on this computer did not start. ${BLOCKED}${why ? `\nWhat it said: ${why.slice(0, 200)}` : ''}`);
}
// The page is swapping itself for a newer version. Wait for the new one.
export async function comeBack() { for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 500)); if (await running()) return; } await ensure(); }
export async function call(name, body = {}, { startServer = false } = {}) {
  const s = startServer ? await ensure() : await running();
  if (!s) throw new Error('No test is running. Run userstumble connect to wait for one.');
  const r = await fetch(`http://127.0.0.1:${s.port}/api/${name}`, { method: 'POST', headers: { 'x-userstumble-token': s.token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error([j.error, ...(j.details || [])].join('\n')); return { ...j, address: address(s) };
}
export function openPage(url) {
  const [c, a] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  try { const p = spawn(c, a, { detached: true, stdio: 'ignore' }); p.on('error', () => {}); p.unref(); } catch {}
}
