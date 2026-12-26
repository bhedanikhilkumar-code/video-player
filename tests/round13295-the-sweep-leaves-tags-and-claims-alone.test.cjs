// Round 13295 (w12): the refs/versions/* refs are phantoms of the claim rule that round 13210 removed, and the sweep deletes
// them - but only them. Three kinds sit in that prefix: a version that merged and was tagged (pure litter), a version that
// merged and has no tag yet (the record a backfill works from, so it stays), and a version that never merged (a claim that
// died). What this guard pins is the classification, the count printed before and after, and the negative that matters most:
// nothing under refs/tags/ or refs/claims/ is touched, because tags are published history and claims are live.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(__dirname, 'fixtures', 'sweep-stub-13295.py');

// a repository of this guard's own, with a first-parent line that introduced 1.0.0, 1.1.0 and 1.2.0, and a tag on v1.0 only
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-'));
const dir = path.join(work, 'repo');
fs.mkdirSync(dir);
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
for (const v of ['1.0.0', '1.1.0', '1.2.0']) {
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'x', version: v }, null, 2) + '\n');
  git('add', 'package.json');
  git('commit', '-qm', 'version ' + v);
}
const first = git('rev-list', '--max-parents=0', 'HEAD');
git('tag', '-a', 'v1.0', '-m', 'the first', first);
// the sweep reads origin/main and the tags on origin, so the fixture needs an origin it can be read from
git('remote', 'add', 'origin', dir);
git('push', '-q', 'origin', 'HEAD:refs/heads/main');
git('push', '-q', 'origin', 'refs/tags/v1.0');
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'));

const log = path.join(work, 'calls.json');
const run = spawnSync('python3', [LAND, '--sweep-version-refs', '--repo-dir', dir], {
  cwd: dir, encoding: 'utf8',
  env: Object.assign({}, process.env, {
    VP_LAND_API_STUB: STUB, VP_LAND_REEXEC: '1', VP_SWEEP_LOG: log,
  }),
});
const out = (run.stdout || '') + (run.stderr || '');
assert.equal(run.status, 0, 'the sweep exits 0 (' + out.slice(-400) + ')');

// the classification
assert.match(out, /refs\/versions\/\* before: 3/, 'it names the count before (' + out.slice(-400) + ')');
assert.match(out, /deleted .*v1\.0/, 'a version that merged and was tagged is deleted (' + out.slice(-400) + ')');
assert.match(out, /deleted .*v9\.9/, 'a version that never merged is deleted (' + out.slice(-400) + ')');
assert.match(out, /keeping v1\.2 - merged at [0-9a-f]{8} and not tagged yet/, 'a version that merged with no tag is kept, and it says why (' + out.slice(-400) + ')');
assert.match(out, /refs\/versions\/\* after: 1/, 'and it names the count after (' + out.slice(-400) + ')');

const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
const deleted = calls.filter((c) => c.method === 'DELETE').map((c) => c.path);
assert.deepEqual(deleted.sort(), ['/repos/bhedanikhilkumar-code/video-player/git/refs/versions/v1.0',
                                  '/repos/bhedanikhilkumar-code/video-player/git/refs/versions/v9.9'],
  'exactly the two litter refs are deleted, nothing else (' + JSON.stringify(deleted) + ')');

// the negative: nothing under tags or claims is deleted, or even read for deletion
const touched = calls.filter((c) => c.method !== 'GET').filter((c) => /refs\/tags\/|refs\/claims\//.test(c.path));
assert.deepEqual(touched, [], 'no write of any kind touches refs/tags/* or refs/claims/* (' + JSON.stringify(touched) + ')');

console.log('PASS the sweep deletes the phantom version refs, keeps the one a backfill needs, and never touches tags or claims');
