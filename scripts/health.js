// Keeps the log of what broke, when, and what fixed it, how the checks are going, and each day's visits and downloads.
// The owner's dashboard reads only this file, because GitHub limits how often a page may ask it directly.
// Usage: node scripts/health.js old.json new.json   (needs GH_TOKEN and the full git history)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const OS = { ubuntu: 'Linux', windows: 'Windows', macos: 'Mac' };
// Says in plain words which part failed.
export function words(check, jobs) {
  const on = [...new Set(jobs.map((j) => OS[j.match(/\((ubuntu|windows|macos)/)?.[1]]).filter(Boolean))].join(', '), at = on ? ` on ${on}` : '', has = (w) => jobs.some((j) => j.startsWith(w));
  if (check === 'Release') return 'A new version did not go out';
  if (check === 'Mac') return 'A test, the install or updating failed on Mac';
  if (check === 'Watch') return [has('website') && 'The website was not working', has('install') && `Installing or updating UserStumble failed${at}`].filter(Boolean).join('. ') || 'The regular check failed';
  return has('setup') && !has('test') ? `First-time setup or updating failed a test${at}` : `A test failed${at}`;
}
// runs: finished runs of one check on the main copy, oldest first. Problems keep whatever was written about them before.
export function follow(check, runs, known, { jobsOf, between }) {
  const list = known.map((p) => ({ ...p })), open = () => list.find((p) => p.check === check && !p.fixed);
  for (const r of runs) {
    const p = open();
    if (r.conclusion === 'success') { if (p && r.at >= p.at) Object.assign(p, { fixed: r.done, how: p.how || (r.sha === p.sha ? 'It passed when tried again. Nothing needed changing.' : between(p.sha, r.sha) || 'Fixed by a newer version.') }); }
    else if (!p && !list.some((x) => x.id === r.id || (x.check === check && x.at <= r.at && r.at <= x.fixed))) {
      const failed = jobsOf(r.id); if (failed.length) list.push({ id: r.id, check, what: words(check, failed), at: r.at, sha: r.sha }); // none failed: GitHub had no free computer
    }
  }
  return list;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const R = 'repos/zacapos/userstumble', gh = (p) => JSON.parse(execFileSync('gh', ['api', `${R}${p}`], { maxBuffer: 5e7 })), [, , from, to] = process.argv;
  let old = {}; try { old = JSON.parse(fs.readFileSync(from, 'utf8')); } catch { /* the first time */ }
  let problems = (old.problems || []).filter((p) => p.what !== 'The regular check failed'); const checks = {};
  const between = (a, b) => { try { return execFileSync('git', ['log', '--reverse', '--format=%s', `${a}..${b}`], { encoding: 'utf8' }).trim().split('\n').slice(0, 3).join('. '); } catch { return ''; } };
  const jobsOf = (id) => gh(`/actions/runs/${id}/jobs`).jobs.filter((j) => ['failure', 'timed_out'].includes(j.conclusion)).map((j) => j.name);
  for (const [check, file, branch = 'main'] of [['Watch', 'watch.yml'], ['Tests', 'test.yml'], ['Mac', 'mac.yml', 'mac'], ['Release', 'release.yml']]) {
    const runs = gh(`/actions/workflows/${file}/runs?branch=${branch}&status=completed&per_page=50`).workflow_runs.filter((r) => ['success', 'failure', 'timed_out'].includes(r.conclusion) && r.event !== 'pull_request').map((r) => ({ id: r.id, conclusion: r.conclusion, at: r.created_at, done: r.updated_at, sha: check === 'Mac' ? r.display_title.split(' ')[1] : r.head_sha })).reverse();
    problems = follow(check, runs, problems, { jobsOf, between });
    const last = runs.findLast((r) => r.conclusion === 'success' || jobsOf(r.id).length); checks[check] = last ? { ok: last.conclusion === 'success', at: last.done, id: last.id } : null;
  }
  // Fixes that have not gone live yet. One that failed is waiting for the owner.
  const tries = gh('/actions/workflows/small-fix.yml/runs?per_page=50').workflow_runs, fixes = gh('/branches?per_page=100').filter((b) => b.name.startsWith('claude/fix-')).map((b) => { const r = tries.find((x) => x.head_branch === b.name); return { title: r?.display_title || b.name, failed: ['failure', 'timed_out'].includes(r?.conclusion), at: r?.updated_at, id: r?.id }; });
  const releases = gh('/releases?per_page=100'), v = releases.find((r) => !r.draft && !r.prerelease), version = v && { tag: v.tag_name, at: v.published_at };
  const assets = releases.flatMap((r) => r.assets), sum = (n) => assets.filter((a) => a.name === n).reduce((t, a) => t + a.download_count, 0);
  const visits = await fetch('https://zacapos.goatcounter.com/counter/TOTAL.json', { signal: AbortSignal.timeout(20000) }).then((r) => r.json()).then((r) => Number(String(r.count).replace(/\D/g, ''))).catch(() => undefined);
  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Australia/Melbourne' }), days = { ...old.days, [day]: { installs: sum('userstumble.tgz'), updates: sum('userstumble-update.tgz'), stars: gh('').stargazers_count, visits } };
  fs.writeFileSync(to, JSON.stringify({ updated: new Date().toISOString(), checks, version, fixes, problems: problems.sort((a, b) => (a.at < b.at ? 1 : -1)), days }, null, 1));
}
