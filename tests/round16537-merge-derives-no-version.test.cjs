// GUARD-BUDGET: 40 s - measured 3 s in this box's own pool on 2026-12-30 (one scratch landing), plus margin.
// Round 16535 (w13), from main and round 16533: a tooling round does not write a version into package.json.
//
// 16533 was a --tooling round, declared package.json, and the landing wrote 403.6.0 into it - and cut no tag, because a tooling round
// publishes nothing. So main carried a version nobody could release, the next round that did publish started above it, and the number
// was spent for nothing. A tooling round's merge carries its base's version; that is what "publishes nothing" means.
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
  "fs.writeFileSync(path.join(root, 'docs', 'probe-merge.md'), '# probe\\n\\na tooling round\\n');",
  "const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();",
  "execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-16537.py', head,",
  "  'docs/probe-merge.md', 'tests/probe-merge.test.cjs', 'rounds/NUMBERS.md'], { cwd: root, stdio: 'inherit' });",
].join('\n'));
fs.writeFileSync(path.join(work, 'tests', 'probe-merge.test.cjs'),
  "const assert = require('assert'); const fs = require('fs'); const path = require('path');\n"
  + "assert.ok(fs.existsSync(path.join(path.resolve(__dirname, '..'), 'docs', 'probe-merge.md')), 'the round carries its file');\n"
  + "console.log('probe: the round carries its file');\n");
const msg = path.join(tmp, 'm.txt'), title = path.join(tmp, 't.txt'), body = path.join(tmp, 'b.txt');
fs.writeFileSync(msg, 'Round 16537 (w13): a merge derives no version for a round that publishes nothing\n');
fs.writeFileSync(title, 'Round 16537 (w13): a merge derives no version for a round that publishes nothing\n');
fs.writeFileSync(body, 'tooling\n');
const spec = path.join(tmp, 'round.json');
fs.writeFileSync(spec, JSON.stringify({
  message_file: msg, title_file: title, body_file: body,
  files: ['docs/probe-merge.md', 'tests/probe-merge.test.cjs', 'rounds/NUMBERS.md'],
  prep: 'node scripts/prep1.cjs',
  patch: ['scripts/patch-16537.py'],
  test: ['tests/probe-merge.test.cjs'],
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

// A round that publishes nothing must not reserve a version at the merge - on main this is where it goes wrong.
const early = fs.existsSync(log) ? JSON.parse(fs.readFileSync(log, 'utf8')) : [];
const earlyRefs = early.filter((c) => (c.path || '').includes('/git/refs')
  && String((c.body && c.body.ref) || '').includes('refs/versions/'));
assert.deepEqual(earlyRefs.map((c) => c.body.ref), [],
  'a round that publishes nothing must not reserve a version at the merge - it reserved: '
  + earlyRefs.map((c) => c.body.ref).join(', ') + ' | landing said: ' + out.slice(-500));

assert.equal(run.status, 0, 'a round that publishes nothing should land carrying its base version: ' + out.slice(-900));

const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
const versionRefs = calls.filter((c) => (c.path || '').includes('/git/refs')
  && String((c.body && c.body.ref) || '').includes('refs/versions/'));
assert.deepEqual(versionRefs.map((c) => c.body.ref), [],
  'a round that publishes nothing must not reserve a version - it reserved: ' + versionRefs.map((c) => c.body.ref).join(', '));

const gql = calls.filter((c) => c.path === '/graphql');
const pkg = gql.map((c) => (c.body.variables.input.fileChanges.additions || []).find((a) => a.path === 'package.json'))
  .filter(Boolean)[0];
if (pkg) {
  const written = Buffer.from(pkg.contents, 'base64').toString('utf8');
  assert.match(written, /"version":\s*"36\.2\.0"/,
    'the merge must carry the base version 36.2.0 - it carried: ' + written.replace(/\s+/g, ' ').slice(0, 120));
}

console.log('round 16537: a merge derives no version for a round that publishes nothing');
