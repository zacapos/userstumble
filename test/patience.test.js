import test from 'node:test'; import assert from 'node:assert/strict';
import { post, go, base } from './helpers.js';
test('an impatient person skips long text and runs out of patience', async () => {
  await post('start', { url: base, goal: 'Make an account', people: ['sam'] });
  let v = await post('look', { who: 'sam' }); assert.doesNotMatch(v.text, /long dry summer/); assert.match(v.text, /did not bother/);
  for (let i = 0; i < 8; i++) v = await go('sam', 'scroll', i % 2 ? 'up' : 'down'); assert.match(v.text, /run out of patience/); await assert.rejects(go('sam', 'back'), /run out of patience/);
});
