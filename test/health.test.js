// The log of what broke and what fixed it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { follow, words } from '../scripts/health.js';
const run = (id, conclusion, sha) => ({ id, conclusion, sha, at: `2026-01-0${id}T00:00:00Z`, done: `2026-01-0${id}T01:00:00Z` }), tools = { jobsOf: () => ['install (windows-latest)'], between: () => 'Fix the install' };
test('a problem opens once, closes with what fixed it, and keeps its words', () => {
  let l = follow('Watch', [run(1, 'success', 'a'), run(2, 'failure', 'b'), run(3, 'failure', 'b')], [], tools); assert.equal(l.length, 1); assert.match(l[0].what, /on Windows/); assert.equal(l[0].fixed, undefined);
  l = follow('Watch', [run(2, 'failure', 'b'), run(3, 'failure', 'b'), run(4, 'success', 'c')], l, tools); assert.deepEqual([l.length, l[0].how, l[0].fixed], [1, 'Fix the install', '2026-01-04T01:00:00Z']);
  assert.deepEqual(follow('Watch', [run(2, 'failure', 'b'), run(3, 'failure', 'b'), run(4, 'success', 'c')], l, tools), l);
  const again = follow('Tests', [run(5, 'success', 'd')], [{ id: 5, check: 'Tests', what: 'A test failed', at: run(5).at, sha: 'd' }], tools); assert.match(again[0].how, /tried again/);
});
test('it says what failed in plain words', () => { assert.equal(words('Watch', ['website']), 'The website was not working'); assert.equal(words('Tests', ['test (ubuntu-latest, 20)', 'test (macos-latest, 24)']), 'A test failed on Linux, Mac'); assert.match(words('Tests', ['setup (windows-latest)']), /setup/); assert.match(words('Mac', ['mac']), /on Mac/); });
test('a check GitHub had no free computer for is not a problem', () => { assert.deepEqual(follow('Watch', [run(1, 'failure', 'a')], [], { ...tools, jobsOf: () => [] }), []); });
