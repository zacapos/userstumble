import { test } from 'node:test'; import assert from 'node:assert/strict'; import { post, base, go } from './helpers.js'; import { robotCheck } from '../src/browser.js'; import { loadRun } from '../src/store.js';

test('knows a robot check when it sees one', () => {
  assert.equal(robotCheck(['https://challenges.cloudflare.com/cdn-cgi/challenge-platform/h/g/turnstile/if/ov2/av0/x/']), 'Cloudflare');
  assert.equal(robotCheck(['https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=normal']), 'reCAPTCHA'); assert.equal(robotCheck(['https://www.google.com/recaptcha/api2/anchor?ar=1&k=x&size=invisible']), null);
  assert.equal(robotCheck(['https://newassets.hcaptcha.com/captcha/v1/x/static/hcaptcha.html#frame=checkbox&id=1']), 'hCaptcha');
  assert.equal(robotCheck(['https://www.youtube.com/embed/x'], 'My app'), null);
});
test('a robot check is not counted as giving up', async () => {
  const { id } = await post('start', { url: base + 'robot.html', goal: 'Sign up', people: ['sam', 'leo'] });
  assert.match((await post('look', { who: 'sam' })).text, /robot check on this page \(Cloudflare\)/); assert.doesNotMatch((await go('sam', 'wait')).text, /robot check/);
  assert.match((await post('finish', { who: 'sam', result: 'blocked', thought: 'It wants to know if I am human.' })).text, /stopped by a robot check/);
  await assert.rejects(post('finish', { who: 'leo', result: 'blocked', thought: 'I never even looked at it.' }), /not looked/);
  await post('look', { who: 'leo' }); await post('finish', { who: 'leo', result: 'gave-up', thought: 'Not worth my time.' }); await post('report', { summary: 'The robot check stopped Sam.' });
  assert.equal(loadRun(id).testers.sam.robot, 'Cloudflare');
  await post('start', { url: base, goal: 'Sign up', people: ['sam'] }); await post('look', { who: 'sam' }); await assert.rejects(post('finish', { who: 'sam', result: 'blocked', thought: 'Pretending there was one.' }), /none was seen/); await post('finish', { who: 'sam', result: 'gave-up', thought: 'Fine, I give up.' });
});
