// Moves the version up by one small step, and names the "## Next" part of the changelog after it.
import fs from 'node:fs';
const edit = (f, fn) => fs.writeFileSync(f, fn(fs.readFileSync(f, 'utf8'))), old = JSON.parse(fs.readFileSync('package.json')).version, [a, b, c] = old.split('.'), now = `${a}.${b}.${Number(c) + 1}`;
edit('package.json', (s) => s.replace(`"version": "${old}"`, `"version": "${now}"`));
edit('package-lock.json', (s) => s.replace(`"version": "${old}"`, `"version": "${now}"`).replace(`"version": "${old}"`, `"version": "${now}"`));
edit('README.md', (s) => s.replace(`version-${old}-`, `version-${now}-`));
const head = `## v${now} (${new Date().toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Australia/Melbourne' })})`;
edit('CHANGELOG.md', (s) => (/^## Next$/m.test(s) ? s.replace(/^## Next$/m, head) : s.replace(/^## v/m, `${head}\n\n- Small fixes\n\n## v`)));
console.log(now);
