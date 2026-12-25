import { test } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { post, base, go, num, cookie, S } from './helpers.js'; import { robotCheck, launchBrowser } from '../src/browser.js'; import { loadRun } from '../src/store.js';

test('knows a robot check when it sees one', () => {
  assert.equal(robotCheck(['https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/g/turnstile/if/ov2/av0/x/']), 'Cloudflare');
  assert.equal(robotCheck(['https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=normal']), 'reCAPTCHA'); assert.equal(robotCheck(['https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=invisible']), null);
  assert.equal(robotCheck(['https://newassets.hcaptcha.com/captcha/v1/x/static/hcaptcha.html#frame=checkbox&id=1']), 'hCaptcha');
  assert.equal(robotCheck(['https://www.youtube.com/embed/x'], 'My app'), null);
});
test('a robot check is not counted as giving up', async () => {
  const { id } = await post('start', { url: base + 'robot.html', goal: 'Sign up', people: ['sam', 'leo'] });
  assert.match((await post('look', { who: 'sam' })).text, /robot check on this page \(Cloudflare\)/); assert.doesNotMatch((await go('sam', 'wait')).text, /robot check/);
  assert.match((await post('finish', { who: 'sam', result: 'blocked', thought: 'It wants to know if I am human.', why: 'The code for this app is not on this computer.' })).text, /stopped by a robot check/);
  await assert.rejects(post('finish', { who: 'leo', result: 'blocked', thought: 'I never even looked at it.' }), /not looked/);
  await post('look', { who: 'leo' }); await post('finish', { who: 'leo', result: 'gave-up', thought: 'Not worth my time.' }); await post('report', { summary: 'The robot check stopped Sam.' });
  assert.equal(loadRun(id).testers.sam.robot, 'Cloudflare'); assert.match(loadRun(id).stuck, /not on this computer/);
  await post('start', { url: base, goal: 'Sign up', people: ['sam'] }); await post('look', { who: 'sam' }); await assert.rejects(post('finish', { who: 'sam', result: 'blocked', thought: 'Pretending there was one.' }), /none was seen/); await post('finish', { who: 'sam', result: 'gave-up', thought: 'Fine, I give up.' });
});

test('a robot check does not end the test: everyone carries on in a copy on this computer', async () => {
  const copy = http.createServer((q, r) => { r.writeHead(q.url === '/robot.html' ? 200 : 404, { 'content-type': 'text/html' }); r.end('<title>App</title><h1>Welcome in</h1><button>Go on</button>'); }); await new Promise((k) => copy.listen(0, '127.0.0.1', k)); const at = `http://localhost:${copy.address().port}/`;
  try {
    const { id } = await post('start', { url: base + 'robot.html', goal: 'Get in', people: ['sam', 'leo'] }), sam = () => loadRun(id).testers.sam;
    await assert.rejects(post('local', { url: at }), /only for when a robot check/); await post('look', { who: 'sam' }); await go('sam', 'wait'); const left = sam().patience;
    const r = await post('finish', { who: 'sam', result: 'blocked', thought: 'It wants to know if I am human.' });
    assert.ok(r.hold); assert.match(r.text, /userstumble local --url/); assert.match(r.text, /never spend money/); assert.equal(loadRun(id).wall.who, 'sam'); assert.equal(sam().result, null);
    await assert.rejects(post('local', { url: 'https://example.com' }), /on this computer/); await assert.rejects(post('local', { url: 'http://localhost:1' }), /Nothing answered/); assert.ok(loadRun(id).wall);
    assert.equal((await post('local', { url: at })).next, 'sam'); assert.equal(loadRun(id).wall, undefined); assert.equal(sam().patience, left + 1);
    const seen = (await post('look', { who: 'sam' })).text; assert.match(seen, /Welcome in/); assert.match(seen, /robot\.html/); await go('sam', 'tap', num(seen, 'Go on'));
    assert.equal(new Set(sam().steps.flatMap((s) => [s.shot, s.after])).size, 4, 'no picture is saved over another'); assert.match((await post('finish', { who: 'sam', result: 'done', thought: 'Finally, I am in.' })).text, /got there/);
    assert.match((await post('look', { who: 'leo' })).text, /Welcome in|error 404/); await post('finish', { who: 'leo', result: 'done', thought: 'Fine, that works.' }); await post('report', { summary: 'Everyone got in on the copy.' }); assert.equal(loadRun(id).url, at);
  } finally { copy.close(); copy.closeAllConnections(); }
});
test('the page keeps up with a test even when nobody tells it anything', async () => {
  const { id } = await post('start', { url: base, goal: 'Sign up', people: ['sam'] }), { browser } = await launchBrowser();
  try {
    const c = await browser.newContext(), at = `http://localhost:${S.port}`, [name, value] = cookie.split('='); await c.addCookies([{ name, value, url: at }]);
    const p = await c.newPage(); await p.addInitScript(() => { window.EventSource = class { readyState = 1; }; }); await p.goto(`${at}/#/test/${id}`); await p.getByText('Opening your app').waitFor();
    await post('look', { who: 'sam' }); await p.getByText('Having a first look.').waitFor({ timeout: 9000 }); await go('sam', 'scroll', 'down'); await p.getByText('Let me see what this does.').waitFor({ timeout: 9000 });
  } finally { await browser.close(); await post('finish', { who: 'sam', result: 'gave-up', thought: 'That is enough of that.' }); }
});
