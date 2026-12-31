// GUARD-BUDGET: 40 s - measured 3 s in this box's own pool (one scratch landing), plus margin.
// Round 16746 (w13's kit, w4): a landing records its own cost on its pull request body.
//
// Nothing durable held a landing's 405 count, its re-apply cycles or its API calls: the ledger has number, lane, date and title,
// and the LANDED line lives in a lane's own scratch log, which dies with the box. The pull request outlives the call and every lane
// can read it, so the cost line is what lets the fleet count its fail rate instead of estimating it.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tooling-version-'));
const work = path.join(tmp, 'work');
const bare = path.join(tmp, 'origin.git');
for (const d of ['scripts', 'tests', 'docs', 'rounds']) fs.mkdirSync(path.join(work, d), { recursive: true });
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html>\n<html><body>\n</body></html>\n');
fs.writeFileSync(path.join(work, 'scripts', 'mkpatch.py'), fs.readFileSync(path.join(ROOT, 'scripts', 'mkpatch.py')));
fs.writeFileSync(path.join(work, 'scripts', 'smoke-load.cjs'), "console.log('SMOKE-OK stub load');\n");
fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'), '#!/bin/sh\nprintf "prepuch: OK\\n"\nexit 0\n');
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'),
  '# Round numbers\n\n| number | lane | date | round |\n| --- | --- | --- | --- |\n');
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'probe', version: '36.2.0' }, null, 2));

// The round's prep: a tooling round that declares package.json and sets a version of its own in it.
fs.writeFileSync(path.join(work, 'scripts', 'prep1.cjs'), [
  "const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');",
  "const root = path.resolve(__dirname, '..');",
  "fs.writeFileSync(path.join(root, 'docs', 'probe-cost.md'), '# probe\\n\\na tooling round\\n');",
  "const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();",
  "execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-16544.py', head,",
  "  'docs/probe-cost.md', 'tests/probe-cost.test.cjs', 'rounds/NUMBERS.md'], { cwd: root, stdio: 'inherit' });",
].join('\n'));
fs.writeFileSync(path.join(work, 'tests', 'probe-cost.test.cjs'),
  "const assert = require('assert'); const fs = require('fs'); const path = require('path');\n"
  + "assert.ok(fs.existsSync(path.join(path.resolve(__dirname, '..'), 'docs', 'probe-cost.md')), 'the round carries its file');\n"
  + "console.log('probe: the round carries its file');\n");
const msg = path.join(tmp, 'm.txt'), title = path.join(tmp, 't.txt'), body = path.join(tmp, 'b.txt');
fs.writeFileSync(msg, 'Round 16544 (w13): a merge derives no version for a round that publishes nothing\n');
fs.writeFileSync(title, 'Round 16544 (w13): a merge derives no version for a round that publishes nothing\n');
fs.writeFileSync(body, 'tooling\n');
const spec = path.join(tmp, 'round.json');
fs.writeFileSync(spec, JSON.stringify({
  message_file: msg, title_file: title, body_file: body,
  files: ['docs/probe-cost.md', 'tests/probe-cost.test.cjs', 'rounds/NUMBERS.md'],
  prep: 'node scripts/prep1.cjs',
  patch: ['scripts/patch-16544.py'],
  test: ['tests/probe-cost.test.cjs'],
}));

git(work, 'init', '-q', '-b', 'main');
git(work, 'config', 'user.email', 'guard@example.invalid');
git(work, 'config', 'user.name', 'guard');
git(work, 'add', '-A');
git(work, 'commit', '-qm', 'base');
const base = git(work, 'rev-parse', 'HEAD');
git(tmp, 'init', '-q', '--bare', bare);
git(work, 'remote', 'add', 'origin', bare);
git(work, 'push', '-q', 'origin', 'main');
// The base's version is TAGGED, which is what "taken" means - and a round that publishes nothing carries it anyway.
git(bare, 'tag', 'v36.2', 'main');
git(work, 'fetch', '-q', 'origin');

const log = path.join(tmp, 'calls.json');
const run = spawnSync('python3', [LAND, '--repo-dir', work, '--stack', '--branch', 'lane13/tooling-probe', '--base', base,
  '--lane', 'w13', '--round', spec], {
  cwd: work, encoding: 'utf8', timeout: 100000,
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
    VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: base, VP_LAND_API_STUB_LOG: log,
    VP_LAND_API_STUB_BASE_VERSION: '36.2.0', VP_LAND_API_STUB_MERGE_VERSION: '36.2.0' },
});
const out = String(run.stdout || '') + String(run.stderr || '');
fs.writeFileSync('/tmp/g-16535-full.txt', out);

assert.equal(run.status, 0, 'the landing should merge: ' + out.slice(-900));

const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
const patches = calls.filter((c) => (c.method || '').toUpperCase() === 'PATCH' && (c.path || '').includes('/pulls/'));
assert.equal(patches.length, 1,
  'a landing must record its cost on its pull request body, once - it patched ' + patches.length + ' time(s) | ' + out.slice(-600));
const trailBody = String((patches[0].body || {}).body || "");
assert.match(trailBody, /landing cost:/, 'the pull request body must carry the landing cost line: ' + trailBody.slice(-300));
assert.match(trailBody, /API call\(s\)/, 'the cost line must name the API calls: ' + trailBody.slice(-300));
assert.match(trailBody, /re-apply cycle\(s\)/, 'the cost line must name the re-apply cycles: ' + trailBody.slice(-300));
assert.match(trailBody, /405\(s\)/, 'the cost line must name the 405s: ' + trailBody.slice(-300));

console.log('round 16544: a landing records its cost on its pull request body');
