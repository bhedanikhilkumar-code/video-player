// GUARD-BUDGET: 40 s - measured 18.2 s in this box's own pool on 2026-12-26, plus margin.
// landing against a real remote; on a night with ten lanes it crossed 30 s once and stopped a landing that had passed
// the gate. Measured with nothing else running: 13 s on the base twice and 13 s on the prepared tree twice.
// Round 12602 (w20), from main: 12467 taught the wait to ask the abandonment rule, with the remote stubbed. This is
// the whole path - a bare remote that really holds refs/locks/land, a lock naming a branch the remote never had, older than
// a beat, and a landing that must break it and go on rather than stop with "another lane held the landing lock".
//
// Round 12602 (w20): the stub behind the landing keeps the objects now (tests/corpse-landing-stub.py). It used to
// answer from a table of literals, so the commit it "created" carried no files and the landing stopped on its own
// commit-tree check - the check being right and the stub being incomplete. Every answer is read out of this fixture's own
// git repository now, so the landing's file list, its tree read and the lane named on the lock are the real ones.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'corpse-'));
const origin = path.join(dir, 'origin.git');
const work = path.join(dir, 'work');
execFileSync('git', ['init', '--bare', '-q', origin]);
execFileSync('git', ['clone', '-q', origin, work]);
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('config', 'user.email', 't@e.invalid'); git('config', 'user.name', 't');
// The probe tree is a real app tree, not a fake page: a landing that cannot load its own tree is not a landing, and a
// minimal page made the smoke load refuse the fixture for the wrong reason.
fs.copyFileSync(path.join(root, 'index.html'), path.join(work, 'index.html'));
for (const f of fs.readdirSync(root).filter((n) => /^app-.*\.js$/.test(n))) {
  fs.copyFileSync(path.join(root, f), path.join(work, f));
}

fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(work, 'tests'), { recursive: true });
fs.mkdirSync(path.join(work, 'rounds'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'land.py'), path.join(work, 'scripts', 'land.py'));
// The prep builds its module with the repo's own mkpatch, so the probe tree carries it too.
fs.copyFileSync(path.join(root, 'scripts', 'mkpatch.py'), path.join(work, 'scripts', 'mkpatch.py'));
for (const f of fs.readdirSync(path.join(root, 'scripts')).filter((n) => /smoke/.test(n))) {
  fs.copyFileSync(path.join(root, 'scripts', f), path.join(work, 'scripts', f));
}
// The round's own test asserts the thing the prep wrote, so a landing that commits a tree the prep did not produce fails
// here rather than passing on a file that only says "ok".
fs.writeFileSync(path.join(work, 'tests', 'a.test.cjs'),
  'const fs = require("node:fs");\n'
  + 'if (!fs.readFileSync("index.html", "utf8").includes("a probe round that changes the page")) {\n'
  + '  console.error("the probe marker is not in index.html"); process.exit(1);\n'
  + '}\n');
fs.writeFileSync(path.join(work, 'scripts', 'check-manifest-declared.py'), 'import sys\nsys.exit(0)\n');
fs.writeFileSync(path.join(work, 'scripts', 'prepush-check.sh'), '#!/bin/sh\necho "prepup: OK"\nexit 0\n');
fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), '# numbers\n');
// Round w13: a landing that allocates a version writes it into package.json and reads it back, so the fixture this
// drives has to carry the file - a tree with no package.json stops at "carries no version at all" before it merges.
fs.writeFileSync(path.join(work, 'package.json'), JSON.stringify({name: 'probe', version: '36.3.0'}, null, 2) + '\n');
git('add', '-A'); git('commit', '-q', '-m', 'base'); git('branch', '-M', 'main'); git('push', '-q', '-u', 'origin', 'main');
const base = git('rev-parse', 'origin/main').trim();
const tree = git('rev-parse', 'HEAD^{tree}').trim();
const stamp = new Date(Date.now() - 9 * 60 * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
// The committer date is the age the rule reads, so it has to be set on the commit itself - a message that merely says "nine
// minutes ago" leaves a lock stamped now, and a fresh lock is one the rule correctly refuses to break.
const lockSha = execFileSync('git', ['commit-tree', tree, '-m', 'held by w13/11756-gone at ' + stamp], {
  cwd: work, encoding: 'utf8',
  env: Object.assign({}, process.env, { GIT_COMMITTER_DATE: stamp, GIT_AUTHOR_DATE: stamp }),
}).trim();
git('update-ref', 'refs/locks/land', lockSha);
git('push', '-q', 'origin', 'refs/locks/land:refs/locks/land');

const tokfile = path.join(dir, 'tok'); fs.writeFileSync(tokfile, 'stub-token\n');
// The stub is copied out of the repo first: loaded in place, its import writes tests/__pycache__ into the tree the fixture
// is running from, and a landing that leaves that behind is a landing nobody asked for.
const stub = path.join(dir, 'corpse-landing-stub.py');
fs.copyFileSync(path.join(root, 'tests', 'corpse-landing-stub.py'), stub);
const msg = path.join(dir, 'msg.txt');
fs.writeFileSync(msg, 'Round 990300 (w4): a probe that meets a corpse lock\n\nA probe.\n');
// The prep owes its "patch <path>" line and a module that carries the round's own content, or the landing aborts before
// it commits. mkpatch builds the module against the base the prep just applied.
const prep = path.join(dir, 'prep.sh');
fs.writeFileSync(prep, 'echo "base ' + base + '"\necho "files index.html"\n'
  + 'printf "\\n<!-- a probe round that changes the page -->\\n" >> index.html\n'
  + 'python3 scripts/mkpatch.py scripts/patch-990300.py ' + base + ' index.html rounds/NUMBERS.md >/dev/null\n'
  + 'echo "patch scripts/patch-990300.py"\n');
const log = path.join(dir, 'calls.jsonl');
const out = spawnSync('python3', ['scripts/land.py', '--branch', 'probe-corpse', '--lane', 'w4', '--base', base,
  '--allow-taken-round', '--message-file', msg, '--title-file', msg, '--body-file', msg,
  '--files', 'index.html', '--test', 'tests/a.test.cjs', '--prep', 'sh ' + prep, '--no-guards', '--no-watch'], {
  cwd: work, encoding: 'utf8',
  env: Object.assign({}, process.env, {
    VP_LAND_API_STUB: stub,
    VP_STUB_LOG: log, VP_STUB_WORK: work,
    VP_GH_TOKEN_FILE: tokfile, VP_LAND_REEXEC: '1', VP_CALL_BUDGET: '105',
  }),
});
const text = (out.stdout || '') + (out.stderr || '');
const tail = text.trim().split('\n').slice(-12).join(' | ');
assert.match(text, /abandoned whatever its age - breaking it from the wait and carrying on/,
  'the wait breaks the corpse and says so: ' + tail);
assert.ok(!/another lane held the landing lock for the whole/.test(text),
  'and the landing is not stopped as a busy lane: ' + tail);
assert.equal(execFileSync('git', ['ls-remote', 'origin', 'refs/locks/land'], { cwd: work, encoding: 'utf8' }).trim(), '',
  'and the ref is gone from the remote');
assert.equal(out.status, 0,
  'and the landing goes on to the end rather than stopping after the break: rc ' + out.status + ' :: ' + tail);
// The green half is a landing that really committed and really merged, read off the calls the landing made rather than
// off a sentence it printed.
const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const committed = calls.filter((c) => c.method === 'POST' && c.path.endsWith('/graphql'));
const merged = calls.filter((c) => c.method === 'PUT' && /\/pulls\/\d+\/merge$/.test(c.path));
assert.equal(committed.length, 1, 'the landing commits once: ' + JSON.stringify(calls.map((c) => c.method + ' ' + c.path)));
assert.equal(merged.length, 1, 'and merges the pull request it opened: ' + JSON.stringify(calls.map((c) => c.method + ' ' + c.path)));
console.log('PASS a corpse lock is broken from the wait and the landing goes on to the commit and the merge');
