import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { promisify } from 'node:util';
import { HOME } from './store.js';

// Raise this when TERMS.md or PRIVACY.md changes in a way people must agree to again.
export const LEGAL_VERSION = 3;
const DAY = 864e5, FILE = path.join(HOME, 'accounts.json'), scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hash = async (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${(await scrypt(pw.normalize('NFKC'), salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })).toString('hex')}`;
const DECOY = await hash(crypto.randomBytes(16).toString('hex'));
const right = async (pw, stored) => { const b = await hash(pw, stored.split(':')[0]); return crypto.timingSafeEqual(Buffer.from(b), Buffer.from(stored)); };
class Refused extends Error { constructor(message, code = 400) { super(message); this.code = code; } }

const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return { users: [], sessions: [] }; throw new Refused('The accounts file could not be read. See accounts.json in the .userstumble folder.', 500); } };
const save = (d) => { fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(d, null, 1), { mode: 0o600 }); fs.renameSync(FILE + '.tmp', FILE); };
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const checkPassword = (pw) => { if (typeof pw !== 'string' || pw.length < 10) throw new Refused('Use at least 10 characters for your password.'); if (pw.length > 200) throw new Refused('That password is too long.'); return pw; };
const mustAgree = (v) => { if (v !== true) throw new Refused('You need to agree to the terms and privacy policy first.'); };
const publicUser = (u) => ({ name: u.name, email: u.email, mustAgree: u.agreed.version !== LEGAL_VERSION });

let wrong = [];
const slowDown = () => { wrong = wrong.filter((t) => Date.now() - t < 60000); if (wrong.length >= 5) throw new Refused('Too many tries. Wait a minute, then try again.', 429); };
const newSession = (d, u) => { const token = crypto.randomBytes(32).toString('hex'); d.sessions = d.sessions.filter((s) => s.until > Date.now()); d.sessions.push({ id: sha(token), user: u.id, until: Date.now() + 30 * DAY }); return token; };

export const anyoneReady = () => load().users.some((u) => u.agreed.version === LEGAL_VERSION);
export const hasUsers = () => load().users.length > 0;
export function whoIs(token) { if (!token) return null; const d = load(), s = d.sessions.find((x) => x.id === sha(token) && x.until > Date.now()); const u = s && d.users.find((x) => x.id === s.user); return u ? { ...publicUser(u), id: u.id } : null; }

// Each returns { token } to log in, { token: '' } to log out, or nothing.
export const auth = {
  async signup(b) {
    const name = str(b.name), email = str(b.email).toLowerCase();
    if (!name || name.length > 80) throw new Refused('Add your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) throw new Refused('That email does not look right.');
    checkPassword(b.password); mustAgree(b.agree);
    const pw = await hash(b.password), d = load(); if (d.users.some((u) => u.email === email)) throw new Refused('There is already an account with that email. Log in instead.');
    const u = { id: crypto.randomUUID(), name, email, password: pw, createdAt: new Date().toISOString(), agreed: { version: LEGAL_VERSION, at: new Date().toISOString() } };
    d.users.push(u); const token = newSession(d, u); save(d); return { token };
  },
  async login(b) {
    slowDown(); const u = load().users.find((x) => x.email === str(b.email).toLowerCase());
    const ok = await right(String(b.password ?? '').slice(0, 200), u?.password || DECOY);
    if (!u || !ok) { wrong.push(Date.now()); throw new Refused('That email or password is not right.', 401); }
    wrong = []; const d = load(), token = newSession(d, u); save(d); return { token };
  },
  async reset(b) {
    // The link is far too long to guess, so wrong passwords never lock someone out of using it.
    checkPassword(b.password); const code = sha(str(b.code)), live = (d) => d.users.find((x) => x.reset && x.reset.id === code && x.reset.until > Date.now());
    if (!live(load())) { wrong.push(Date.now()); throw new Refused('That link has run out. Run userstumble reset-password again.'); }
    const pw = await hash(b.password), d = load(), u = live(d);
    if (!u) { wrong.push(Date.now()); throw new Refused('That link has run out. Run userstumble reset-password again.'); }
    u.password = pw; delete u.reset; d.sessions = d.sessions.filter((s) => s.user !== u.id); const token = newSession(d, u); wrong = []; save(d); return { token };
  },
  async agree(b, me) { mustAgree(b.agree); const d = load(); d.users.find((u) => u.id === me.id).agreed = { version: LEGAL_VERSION, at: new Date().toISOString() }; save(d); },
  async logout(b, me, token) { const d = load(); d.sessions = d.sessions.filter((s) => s.id !== sha(token)); save(d); return { token: '' }; },
  async remove(b, me) {
    slowDown(); const u = load().users.find((x) => x.id === me.id);
    if (!(await right(String(b.password ?? '').slice(0, 200), u.password))) { wrong.push(Date.now()); throw new Refused('That password is not right.', 401); }
    const d = load(); d.users = d.users.filter((x) => x.id !== me.id); d.sessions = d.sessions.filter((s) => s.user !== me.id); save(d); return { token: '' };
  },
};
export const NEEDS_LOGIN = ['agree', 'logout', 'remove'];
// Used by the terminal command. Only someone who can already use this computer can run it.
export function resetCode(email) {
  const d = load(), u = d.users.find((x) => x.email === str(email).toLowerCase()); if (!u) throw new Error('There is no account with that email on this computer.');
  const code = crypto.randomBytes(24).toString('hex'); u.reset = { id: sha(code), until: Date.now() + 30 * 60000 }; save(d); return code;
}
