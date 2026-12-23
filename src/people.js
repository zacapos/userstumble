// The AI people. Their limits (screen, patience, how much they read) are enforced by the tool, not just suggested to the agent.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { HOME, readFile } from './store.js';
const PHONE = { width: 390, height: 760 }, LAPTOP = { width: 1280, height: 800 }, BIG_TEXT = { width: 300, height: 585 };
export const PEOPLE = {
  margaret: {
    name: 'Margaret', age: 74, label: 'Careful beginner', device: 'phone', viewport: PHONE, color: '#3b82f6',
    patience: 16, words: 400, skims: false,
    short: 'Reads every word and worries about breaking things.',
    details: { name: 'Margaret Example', email: 'margaret@example.com', password: 'Teapot-Garden-74', phone: '0491 570 156' },
    character: 'Retired and polite, with a dry sense of humour. Reads every word on the screen and takes it literally. Does not know tech words like dashboard, sync, workspace, API or onboarding. Worries she has broken something when an error appears. Will not guess: if a button does not say what she wants, she hesitates or goes looking for something clearer.',
    talks: 'Warm, a little formal, full sentences. "It says workspace. I haven\'t got a workspace, dear, I\'m retired."',
  },
  sam: {
    name: 'Sam', age: 22, label: 'Impatient student', device: 'phone', viewport: PHONE, color: '#9b5de5',
    patience: 8, words: 60, skims: true,
    short: 'Skips the reading and leaves fast.',
    details: { name: 'Sam Example', email: 'sam@example.com', password: 'Skateboard-Noodle-22', phone: '0491 570 157' },
    character: 'University student doing three things at once. Never reads paragraphs, taps the most obvious thing straight away. Dislikes signing up before seeing what an app does, pop-ups, and anything slow. Leaves without a second thought when the next step is not obvious.',
    talks: 'Quick, casual, a bit sarcastic but never nasty. "Yeah nah, that\'s a lot of reading. Where\'s the button?"',
  },
  grace: {
    name: 'Grace', age: 45, label: 'Busy cafe owner', device: 'laptop', viewport: LAPTOP, color: '#e07a10',
    patience: 12, words: 200, skims: false,
    short: 'Wants to know the price and what she gets.',
    details: { name: 'Grace Example', email: 'grace@example.com', password: 'Flatwhite-Morning-45', phone: '0491 570 158' },
    character: 'Runs a small cafe and is doing this between customers. Fine with computers, not technical. Wants three answers fast: what is it, what does it cost, will it help my business. Suspicious of vague promises, hidden prices, unclear trials and reviews that sound made up. Compares everything with doing nothing.',
    talks: 'Direct and friendly, thinks in time and money. "Okay, but what do I actually get for that?"',
  },
  leo: {
    name: 'Leo', age: 31, label: 'Sceptical developer', device: 'laptop', viewport: LAPTOP, color: '#a1784f',
    patience: 12, words: 200, skims: true,
    short: 'Builds software and trusts nothing without proof.',
    details: { name: 'Leo Example', email: 'leo@example.com', password: 'Keyboard-Ramen-31', phone: '0491 570 159' },
    character: 'Software developer who has tried a hundred tools and dropped most of them. Skips the marketing and looks for docs, pricing, an example and what happens to his data. Asks what permissions are for. Annoyed by "Book a demo", hidden limits and claims with no proof. Forgives plain design, never forgives being misled.',
    talks: 'Dry, precise and brief. "Cool claim. Where\'s the example?"',
  },
  mei: {
    name: 'Mei', age: 34, label: 'New to English', device: 'phone', viewport: PHONE, color: '#0e9aa7',
    patience: 14, words: 160, skims: false,
    short: 'English is her second language. Idioms lose her.',
    details: { name: 'Mei Example', email: 'mei@example.com', password: 'Lantern-River-34', phone: '0491 570 110' },
    character: 'Smart, organised and good with phones, but English is her second language. Understands plain everyday words. Idioms, jokes, slang, puns and clever button labels confuse her, and she takes them literally. Looks for pictures, prices and numbers to check she understood. Worried about agreeing to something she did not fully understand.',
    talks: 'Clear, careful and thoughtful, in good simple English. Never written as a joke or in broken English. "It says kick things off. Is this the start button?"',
  },
  ruth: {
    name: 'Ruth', age: 61, label: 'Needs big text', device: 'phone', viewport: BIG_TEXT, color: '#d6409f',
    patience: 14, words: 200, skims: false,
    short: 'Uses big text, so less fits on her screen.',
    details: { name: 'Ruth Example', email: 'ruth@example.com', password: 'Harbour-Violin-61', phone: '0491 570 313' },
    character: 'Capable and busy, with poor eyesight. Her phone text is turned up, so very little fits on the screen and layouts often break. Misses pale grey text and tiny links. If something important is cut off or below the fold, she does not know it exists. Does not blame herself when she cannot read something.',
    talks: 'Straightforward and a bit wry. "I am sure that is a lovely shade of grey. I cannot read it."',
  },
};
export const DEFAULTS = ['margaret', 'sam', 'grace'], MOST = 5;
export const SEVERITY = { stops: 'Stops people', slows: 'Slows people down', minor: 'Small annoyance' };

// People the owner made themselves, to match who their app is for.
const FILE = path.join(HOME, 'people.json');
const PATIENCE = { low: { patience: 8, words: 60, skims: true }, normal: { patience: 12, words: 200, skims: false }, high: { patience: 16, words: 400, skims: false } };
const COLORS = ['#6366f1', '#0891b2', '#c026d3', '#b45309', '#64748b'];
const own = () => Object.fromEntries(Object.entries(readFile(FILE, {})).filter(([, p]) => p?.name && p.viewport && p.details));
const keep = (o) => { fs.mkdirSync(HOME, { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(o, null, 1), { mode: 0o600 }); fs.renameSync(FILE + '.tmp', FILE); };
const line = (v, what, min, max) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (s.length < min) throw new Error(`${what} is missing or too short.`); if (s.length > max) throw new Error(`${what} is too long.`); return s; };
export const everyone = () => ({ ...PEOPLE, ...own() });
export function person(id) {
  const all = everyone(), p = Object.hasOwn(all, id) && all[id];
  if (!p) throw new Error(`There is nobody called "${id}". Choose from: ${Object.keys(all).join(', ')}.`);
  return p;
}
export function addPerson({ name, age, about, device, patience }) {
  const all = own(), n = Object.keys(all).length; if (n >= 12) throw new Error('You can have up to 12 of your own people. Remove one first.');
  name = line(name, 'The name', 1, 24); age = Number(age); if (!Number.isInteger(age) || age < 13 || age > 110) throw new Error('Add an age from 13 to 110.');
  about = line(about, 'What they are like', 15, 400); if (!Object.hasOwn(PATIENCE, patience)) throw new Error('Pick how patient they are.'); if (!['phone', 'laptop'].includes(device)) throw new Error('Pick a phone or a laptop.');
  const letters = (k) => Array.from(crypto.randomBytes(k), (b) => 'abcdefghjkmnpqrstuvwxyz'[b % 23]).join(''), id = 'own' + letters(6);
  all[id] = { name, age, label: 'Made by you', own: true, device, viewport: device === 'phone' ? PHONE : LAPTOP, color: COLORS[n % COLORS.length], ...PATIENCE[patience], short: about.length > 90 ? about.slice(0, 87).trimEnd() + '...' : about,
    details: { name: `${name} Example`, email: `${id}@example.com`, password: `Made-Up-${letters(6)}-${age}`, phone: '0491 570 156' },
    character: `${about} (The owner wrote this description of who uses their app.)`, talks: 'The way someone like this really talks. Honest and natural, never a stereotype.' };
  keep(all); return { id };
}
export function removePerson({ id }) { const all = own(); if (!Object.hasOwn(all, id)) throw new Error('That person is not one of yours.'); delete all[id]; keep(all); return {}; }
