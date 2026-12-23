// Reads the first page of an app and suggests what people could try to do there.
// No AI needed: it looks at the buttons and links, so it is quick and free. Only fixed words go into a suggestion, never the page's own sentences.
import { launchBrowser, Tester } from './browser.js'; import { everyone } from './people.js'; import { appUrl, checkMayTest } from './store.js';
const SAFE = /^(?:\+\s*)?(new|create|add|make|write|upload)\s+(?:an?\s+|your\s+|my\s+|first\s+)*([a-z]{3,14}(?: [a-z]{3,14})?)$/i;
const RULES = [
  [/\bfree (?:\w+ )?(scan|check|audit|report|quote|demo|test|sample|consultation)\b/i, (m) => `Get the free ${m[1].toLowerCase()}`],
  [/\b(?:check|scan|test|analy[sz]e) (?:my|your) (site|website|business|store|page)\b/i, (m) => `Check your ${m[1].toLowerCase()}`],
  [/\bfree trial\b|\btrial\b/i, () => 'Start a free trial'],
  [SAFE, (m) => (/^(account|free account|profile)$/i.test(m[2]) ? 'Sign up for an account' : `${/new/i.test(m[1]) ? 'Make' : m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()} a ${m[2].toLowerCase()}`.replace(/ a ([aeiou])/, ' an $1'))],
  [/\bsign ?up\b|\bregister\b|\bget started\b|\bjoin (?:free|now|us)\b|\bcreate (?:an |your )?(?:free )?account\b|\btry (?:it )?(?:for )?free\b/i, () => 'Sign up for an account'],
  [/\bwait(?:ing)? ?list\b/i, () => 'Join the waitlist'],
  [/\bbook (?:a |an )?(demo|call|table|appointment|meeting)\b/i, (m) => `Book a ${m[1].toLowerCase()}`.replace('a appointment', 'an appointment')],
  [/\badd to (?:cart|bag|basket)\b|\bshop now\b|^shop$|\bbuy now\b/i, () => 'Find something to buy and add it to the cart'],
  [/\bdownload\b|\binstall\b/i, () => 'Find out how to get the app'],
  [/\bpricing\b|^plans?\b|^prices\b/i, () => 'Find out what it costs'],
  [/\bsubscribe\b|\bnewsletter\b/i, () => 'Sign up for the newsletter'],
  [/\bcontact\b|\bget in touch\b/i, () => 'Find out how to contact them'],
];
export function suggest(words) {
  const out = []; for (const [re, say] of RULES) { const m = words.map((w) => w.replace(/\s+/g, ' ').trim()).filter((w) => w && w.length < 60).map((w) => re.exec(w)).find(Boolean); if (m) { const s = say(m); if (!out.includes(s)) out.push(s); } }
  return out.length ? out.slice(0, 3) : ['Work out what this does and how to start'];
}
const seen = new Map();
export async function ideas({ url }) {
  const u = appUrl(url); checkMayTest(u);
  if (seen.has(u.href)) return seen.get(u.href);
  const { browser } = await launchBrowser(); const t = new Tester({ browser, who: 'sam', person: everyone().sam, url: u.href, allowed: [u.host], lookOnly: true, saveShot: async () => '' });
  try {
    await t.open(); const words = await t.page.evaluate(() => [...document.querySelectorAll('a,button,[role=button],input[type=submit]')].slice(0, 400).map((e) => (e.innerText || e.value || e.getAttribute('aria-label') || '').slice(0, 80)));
    const r = { ideas: suggest(words) }; if (seen.size > 50) seen.clear(); seen.set(u.href, r); setTimeout(() => seen.delete(u.href), 10 * 60e3).unref(); return r;
  } finally { await t.close(); await browser.close().catch(() => {}); }
}
