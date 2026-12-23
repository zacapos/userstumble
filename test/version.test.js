import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const read = (file) => fs.readFileSync(path.join(import.meta.dirname, '..', file), 'utf8');
test('the version number matches everywhere', () => {
  const { version } = JSON.parse(read('package.json')), lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, version); assert.equal(lock.packages[''].version, version);
  assert.equal(read('README.md').match(/badge\/version-([^-]+)-/)?.[1], version);
  assert.equal(read('CHANGELOG.md').match(/^## v(\S+)/m)?.[1], version);
});
