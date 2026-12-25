import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { parseArgs } from 'node:util';
import { everyone } from './people.js'; import { brief, testText } from './brief.js';
import { call, comeBack, ensure, running, address, openPage } from './client.js';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const HELP = `UserStumble: AI people with different habits try your app and show you where they got stuck.

  userstumble connect --agent "Your name" [--wait 90]   Wait for the owner to press a button on their page, then do that job
  userstumble ready --test <id> --url http://localhost:3000   The app is running here, so test it again with the same people

  userstumble start <link> --goal "Sign up and make a project" [--as margaret,sam,grace] [--allow-forms] [--no-open]
  userstumble look --who margaret
  userstumble act tap 3 --who margaret --thought "..."
  userstumble act type 4 "some text" --who margaret --thought "..."
  userstumble act choose 5 "Option" | scroll down | scroll up | back | press enter | wait   (same --who and --thought)
  userstumble finish --who margaret --result done|gave-up|blocked --thought "..."
  userstumble local --url http://localhost:3000   A robot check stopped someone, so everyone carries on in a copy running here
  userstumble problem --who margaret --step 4 --severity stops|slows|minor --circle "words on that screen" --title "..." --story "..." --fix "..."
  userstumble report --summary "..." [--good "..."]

  userstumble open     Open the results page
  userstumble people   Who can test your app
  userstumble guide    Full instructions for AI agents
  userstumble updates off|on   It updates itself. This stops or starts that
  userstumble doctor   Check this computer is ready
  userstumble mcp      Run as an MCP server, for agents that cannot use a terminal
  userstumble reset-password you@example.com   Forgot your password
  userstumble stop     Stop the local page

Only test apps you own or have permission to test.`;
const OPT = { goal: 's', as: 's', who: 's', thought: 's', result: 's', title: 's', story: 's', fix: 's', step: 's', severity: 's', circle: 's', summary: 's', good: 's', run: 's', port: 's', agent: 's', wait: 's', test: 's', url: 's', why: 's', 'allow-forms': 'b', 'look-only': 'b', 'no-open': 'b', help: 'b', version: 'b' };
const options = Object.fromEntries(Object.entries(OPT).map(([k, t]) => [k, { type: t === 's' ? 'string' : 'boolean' }]));
const show = (r) => console.log(`${r.text}\nScreenshot: ${r.shot}`);

async function main() {
  const { values: v, positionals: [cmd, ...rest] } = parseArgs({ options, allowPositionals: true });
  if (v.version) return console.log(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'))).version);
  if (!cmd || v.help || cmd === 'help') return console.log(HELP);
  const base = { run: v.run, who: v.who };
  switch (cmd) {
    case 'serve': { const { serve } = await import('./server.js'); const s = await serve(v.port ? { port: Number(v.port) } : {}); console.log(`${s.already ? 'Already running' : 'Running'} at http://localhost:${s.port}`); if (s.already) process.exit(0); return; }
    case 'mcp': return (await import('./mcp.js')).startMcp();
    case 'guide': return console.log(fs.readFileSync(path.join(ROOT, 'docs', 'GUIDE.md'), 'utf8'));
    case 'people': return console.log(Object.entries(everyone()).map(([k, p]) => brief(k, p)).join('\n\n'));
    case 'doctor': {
      const { launchBrowser } = await import('./browser.js'); const { browser, name } = await launchBrowser(); await browser.close();
      return console.log(`Ready. Node ${process.version}, browser: ${name}.`);
    }
    case 'updates': { const u = await import('./update.js'); if (['on', 'off'].includes(rest[0])) u.turn(rest[0] === 'on'); return console.log(u.isOn() ? 'UserStumble updates itself.' : `UserStumble does not update itself. To update, run: ${u.COMMAND}`); }
    case 'open': { const s = await ensure(); openPage(address(s)); return console.log(address(s)); }
    case 'reset-password': { const { resetCode } = await import('./accounts.js'); const code = resetCode(rest[0]), s = await ensure(), url = `${address(s)}/#/reset/${code}`; if (!v['no-open']) openPage(url); return console.log(`Choose a new password here (works for 30 minutes):\n${url}`); }
    case 'stop': { if (!(await running())) return console.log('It was not running.'); await call('stop'); for (let i = 0; i < 60 && (await running()); i++) await new Promise((r) => setTimeout(r, 100)); return console.log('Stopped.'); }
    case 'connect': {
      const s = await ensure(), end = Date.now() + (Number(v.wait) || 90) * 1000; if (!v['no-open'] && !s.greeted) { openPage(address(s)); console.log(`The page: ${address(s)} (if it did not open by itself, give the owner this link)`); }
      for (;;) { const left = (end - Date.now()) / 1000, r = await call('wait', { agent: v.agent, seconds: Math.min(left, 240), more: left > 242 }); if (r.restarting) { await comeBack(); continue; } if (!r.again || end - Date.now() < 1500) return console.log(r.text); }
    }
    case 'ready': return console.log((await call('ready', { test: v.test, url: v.url }, { startServer: true })).text);
    case 'start': {
      const s0 = await ensure(), { anyoneReady } = await import('./accounts.js'); if (!anyoneReady() && !v['no-open']) openPage(address(s0));
      const r = await call('start', { url: rest[0], goal: v.goal, people: v.as?.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean), allowForms: v['allow-forms'], lookOnly: v['look-only'] || undefined }, { startServer: true });
      const page = `${r.address}/#/test/${r.id}`; if (!v['no-open']) openPage(page);
      return console.log(testText(r));
    }
    case 'look': return show(await call('look', base));
    case 'act': { const [action, target, ...text] = rest; return show(await call('act', { ...base, action, target, text: text.join(' ') || undefined, thought: v.thought })); }
    case 'finish': { const r = await call('finish', { ...base, result: v.result, thought: v.thought, why: v.why }); return console.log(r.hold ? r.text : `${r.text}\n${r.waiting.length ? `Next: userstumble look --who ${r.waiting[0]}` : 'Everyone has finished. Now save up to 3 problems with "userstumble problem", then write "userstumble report".'}`); }
    case 'local': { const r = await call('local', { run: v.run, url: v.url }); return console.log(`${r.text}${r.next ? `\nNext: userstumble look --who ${r.next}` : ''}`); }
    case 'problem': return console.log((await call('problem', { ...base, title: v.title, story: v.story, fix: v.fix, step: v.step, severity: v.severity, circle: v.circle })).text);
    case 'report': { const r = await call('report', { run: v.run, summary: v.summary, good: v.good }); return console.log(`${r.text}\nSee it here: ${r.address}/#/test/${r.id}\nAs a file: ${r.file}\n${r.next}`); }
    default: throw new Error(`I don't know "${cmd}". Run userstumble help.`);
  }
}
main().catch((e) => { console.error('Problem: ' + e.message); process.exitCode = 1; });
