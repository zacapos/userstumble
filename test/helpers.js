// Starts a small demo app and a private copy of the local page for each test file.
import { before, after } from 'node:test'; import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.USERSTUMBLE_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'userstumble-')); process.env.USERSTUMBLE_IN_TEST = '1';
const { serve } = await import('../src/server.js');
let app; export let joins = 0, base, S;
export const post = async (name, body, token = S.token) => { const r = await fetch(`http://127.0.0.1:${S.port}/api/${name}`, { method: 'POST', headers: { 'x-userstumble-token': token }, body: JSON.stringify(body) }); const j = await r.json(); if (!r.ok) throw new Error(j.error); return j; };
export const num = (t, name) => t.match(new RegExp(`\\[(\\d+)\\] [a-z ]+"${name}`))?.[1];
export const go = (who, action, target, text) => post('act', { who, action, target, text, thought: 'Let me see what this does.' });
before(async () => {
  app = http.createServer((q, r) => { if (q.url === '/api/join') { joins++; q.resume(); r.writeHead(joins === 1 ? 422 : 200); return r.end(); } const f = path.join(import.meta.dirname, 'app', q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); });
  await new Promise((k) => app.listen(0, '127.0.0.1', k)); base = `http://localhost:${app.address().port}/`; S = await serve({ port: 0 }); if (!process.env.NO_ACCOUNT) ({ cookie } = await browser('signup', { name: 'Test', email: 'test@example.com', password: 'a-test-password', agree: true }));
});
after(async () => { await S.shutdown(); app.close(); app.closeAllConnections(); });


export let cookie = '';
export const page = async (what, body, headers = {}) => { const o = `http://localhost:${S.port}`; const r = await fetch(`${o}/api/do/${what}`, { method: 'POST', headers: { origin: o, 'content-type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
// What the page does when someone signs up or logs in.
export const browser = async (what, body, headers = {}) => { const o = `http://localhost:${S.port}`; const r = await fetch(`${o}/api/auth/${what}`, { method: 'POST', headers: { origin: o, 'content-type': 'application/json', cookie, ...headers }, body: JSON.stringify(body) }); return { status: r.status, error: (await r.json()).error, cookie: (r.headers.get('set-cookie') || '').split(';')[0], flags: r.headers.get('set-cookie') || '' }; };
