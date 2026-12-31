// GUARD-BUDGET: 12 s - measured 6.5 s in this box's own pool on 2026-12-30 (a lost merge costs the 3 s pause), plus margin.
// Round 16450 (w13): a merge refused with 405 is asked again, and the stand-in API can actually refuse it.
//
// The 405 route was the one nobody drove. tests/fixtures/land-api-stub.py raised its 405 with `urllib.error.HTTPError` while the
// same function imported `urllib.error` further down, which makes `urllib` a local name for the whole function - so the raise
// itself died with UnboundLocalError and no guard that tried to lose a merge ever saw a 405. A guard cannot prove the retry
// against a stub that cannot raise the refusal it is proving.
//
// This drives a whole landing through the stand-in with one merge lost (VP_LAND_API_STUB_CONFLICT_ONCE), and asserts what a
// lane sees: the landing says the merge was refused with 405 and asks again, and the round lands. It reads the stub's own call
// log for the second ask, so it is checking the API traffic and not the sentence.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-merge-'));
const work = path.join(tmp, 'work');
const bare = path.join(tmp, 'origin.git');
for (const d of ['scripts', 'tests', 'docs', 'rounds']) fs.mkdirSync(path.join(work, d), { recursive: true });
fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html>\n<html><body>\n</body></html>\n');
fs.writeFileSync(path.join(work, 'scripts', 'mkpatch.py'), fs.readFileSync(path.join(ROOT, 'scripts', 'mkpatch.py')));
fs.writeFileSync(path.join(work, 'scripts', 'smoke-load.cjs'), "console.log('SMOKE-OK stub load');\n");
fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'),
  '#!/bin/sh\nprintf "prepush-check: OK stub gate\\n"\nexit 0\n');
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'),
  '# Round numbers\n\nOne line per number, added by the landing that took it.\n\n| number | lane | date | round |\n'
  + '| --- | --- | --- | --- |\n');
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({ name: 'probe', version: '36.2.0' }, null, 2));

// The round's own prep: it writes the file it adds and the version it declares, then declares the module against the base.
fs.writeFileSync(path.join(work, 'scripts', 'prep1.cjs'), [
  "const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');",
  "const root = path.resolve(__dirname, '..');",
  "fs.writeFileSync(path.join(root, 'docs', 'probe-405.md'), '# probe\\n\\nthe 405 route is driven\\n');",
  "const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));",
  "pkg.version = '36.3.0';",
  "fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify(pkg, null, 2));",
  "const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();",
  "execFileSync('python3', ['scripts/mkpatch.py', '--declarations-only', 'package.json', 'scripts/patch-16450.py', head,",
  "  'docs/probe-405.md', 'tests/probe-405.test.cjs', 'rounds/NUMBERS.md', 'package.json'], { cwd: root, stdio: 'inherit' });",
].join('\n'));
fs.writeFileSync(path.join(work, 'tests', 'probe-405.test.cjs'),
  "const assert = require('assert'); const fs = require('fs'); const path = require('path');\n"
  + "assert.ok(fs.existsSync(path.join(path.resolve(__dirname, '..'), 'docs', 'probe-405.md')), 'the round carries its file');\n"
  + "console.log('probe: the round carries its file');\n");
const msg = path.join(tmp, 'm.txt');
const title = path.join(tmp, 't.txt');
const body = path.join(tmp, 'b.txt');
fs.writeFileSync(msg, 'Round 16450 (w13): a merge refused with 405 is asked again\n');
fs.writeFileSync(title, 'Round 16450 (w13): a merge refused with 405 is asked again\n');
fs.writeFileSync(body, 'a lost merge\n');
const spec = path.join(tmp, 'round.json');
fs.writeFileSync(spec, JSON.stringify({
  message_file: msg, title_file: title, body_file: body,
  files: ['docs/probe-405.md', 'tests/probe-405.test.cjs', 'rounds/NUMBERS.md', 'package.json'],
  prep: 'node scripts/prep1.cjs',
  patch: ['scripts/patch-16450.py'],
  test: ['tests/probe-405.test.cjs'],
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

const lost = path.join(tmp, 'lost-one-merge');
const log = path.join(tmp, 'calls.json');
const run = spawnSync('python3', [LAND, '--repo-dir', work, '--stack', '--branch', 'lane13/405-probe', '--base', base,
  '--lane', 'w13', '--round', spec], {
  cwd: work, encoding: 'utf8', timeout: 100000,
  env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', VP_CALL_BUDGET: '900', VP_LAND_REEXEC: '1',
    VP_LAND_API_STUB: STUB, VP_LAND_API_STUB_MAIN: base, VP_LAND_API_STUB_LOG: log,
    VP_LAND_API_STUB_BASE_VERSION: '36.2.0', VP_LAND_API_STUB_MERGE_VERSION: '36.3.0',
    VP_LAND_API_STUB_CONFLICT_ONCE: lost },
});
const out = String(run.stdout || '') + String(run.stderr || '');
fs.writeFileSync('/tmp/g-16450-full.txt', out);

assert.ok(fs.existsSync(lost), 'the stand-in lost exactly one merge - a stub that never refuses proves nothing: ' + out.slice(-700));
assert.match(out, /refused with http 405 \(ask 1 of/,
  'the landing should say the merge was refused with 405 and that it asks again: ' + out.slice(-700));
const asks = JSON.parse(fs.readFileSync(log, 'utf8')).filter((c) => /\/pulls\/\d+\/merge$/.test(c.path));
assert.ok(asks.length >= 2, 'the merge should be asked at least twice - one refusal and one more ask, got ' + asks.length);
assert.equal(run.status, 0, 'the round should land once the second ask is answered: ' + out.slice(-900));
assert.match(out, /LANDED commit=/, 'the landing should print its LANDED line: ' + out.slice(-700));

console.log('round 16450: the stand-in API refuses a merge with 405, the landing says so and asks again, and the round lands');
