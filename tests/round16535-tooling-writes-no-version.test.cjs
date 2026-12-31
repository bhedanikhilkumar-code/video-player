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
  "fs.writeFileSync(path.join(root, 'docs', 'probe-tooling.md'), '# probe\\n\\na tooling round\\n');",
  "const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));",
  "pkg.version = '36.3.0';",
  "fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg, null, 2));",
  "const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();",
  "execFileSync('python3', ['scripts/mkpatch.py', '--declarations-only', 'package.json', 'scripts/patch-16535.py', head,",
  "  'docs/probe-tooling.md', 'tests/probe-tooling.test.cjs', 'rounds/NUMBERS.md', 'package.json'], { cwd: root, stdio: 'inherit' });",
].join('\n'));
fs.writeFileSync(path.join(work, 'tests', 'probe-tooling.test.cjs'),
  "const assert = require('assert'); const fs = require('fs'); const path = require('path');\n"
  + "assert.ok(fs.existsSync(path.join(path.resolve(__dirname, '..'), 'docs', 'probe-tooling.md')), 'the round carries its file');\n"
  + "console.log('probe: the round carries its file');\n");
const msg = path.join(tmp, 'm.txt'), title = path.join(tmp, 't.txt'), body = path.join(tmp, 'b.txt');
fs.writeFileSync(msg, 'Round 16535 (w13): a tooling round does not write a version\n');
fs.writeFileSync(title, 'Round 16535 (w13): a tooling round does not write a version\n');
fs.writeFileSync(body, 'tooling\n');
const spec = path.join(tmp, 'round.json');
fs.writeFileSync(spec, JSON.stringify({
  message_file: msg, title_file: title, body_file: body,
  files: ['docs/probe-tooling.md', 'tests/probe-tooling.test.cjs', 'rounds/NUMBERS.md', 'package.json'],
  prep: 'node scripts/prep1.cjs',
  patch: ['scripts/patch-16535.py'],
  test: ['tests/probe-tooling.test.cjs'],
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
git(work, 'fetch', '-q', 'origin');

const log = path.join(tmp, 'calls.json');
const run = spawnSync('python3', [LAND, '--repo-dir', work, '--stack', '--branch', 'lane13/tooling-probe', '--base', base,
  '--lane', 'w13', '--round', spec, '--tooling'], {
  cwd: work, encoding: 'utf8', timeout: 100000,
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
    VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: base, VP_LAND_API_STUB_LOG: log,
    VP_LAND_API_STUB_BASE_VERSION: '36.2.0', VP_LAND_API_STUB_MERGE_VERSION: '36.3.0' },
});
const out = String(run.stdout || '') + String(run.stderr || '');
fs.writeFileSync('/tmp/g-16535-full.txt', out);
assert.equal(run.status, 0, 'a tooling round that declares package.json should still land: ' + out.slice(-900));

const calls = JSON.parse(fs.readFileSync(log, 'utf8')).filter((c) => c.path === '/graphql');
const pkg = calls.map((c) => (c.body.variables.input.fileChanges.additions || []).find((a) => a.path === 'package.json'))
  .filter(Boolean)[0];
assert.ok(pkg, 'the tooling round should still commit the tree it was given, and the stub log has no package.json in it');
const written = Buffer.from(pkg.contents, 'base64').toString('utf8');
assert.match(written, /"version":\s*"36\.2\.0"/,
  'a tooling round publishes nothing, so its commit must carry the base version 36.2.0 - it carried: ' + written.replace(/\s+/g, ' ').slice(0, 120));

console.log('round 16535: a tooling round carries its base version into the merge and writes no version of its own');
