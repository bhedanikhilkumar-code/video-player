// Round 13385 (w19), from main and the fake-landing harness: rule 3 of scripts/prepush-check.sh only ever asked about the
// lines a diff REMOVED, so a changed file the patch never mentions passed the gate as long as it only gained lines. The
// harness proved it end to end - README.md with one line added walked through the gate and on to the push - and that is
// the same stale tree rule 3 exists for: the worktree holds a change this patch did not make. The check is on the changed
// set now, so a file that gains a line without being declared refuses with the sentence a file that loses one always got.
//
// The gate is the real scripts/prepush-check.sh, run on a fixture repository: no stub of the rule under test.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-foreign-'));
  const origin = path.join(dir, 'origin.git');
  const work = path.join(dir, 'work');
  execFileSync('git', ['init', '--bare', '-q', origin]);
  execFileSync('git', ['clone', '-q', origin, work]);
  const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
  git('config', 'user.email', 'test@example.invalid');
  git('config', 'user.name', 'the changed-set test');
  fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html><title>t</title>\n');
  fs.writeFileSync(path.join(work, 'README.md'), '# fixture\n\nfirst line\nsecond line\n');
  fs.mkdirSync(path.join(work, 'scripts'), { recursive: true });
  // The gate under test, and the one check beside it that refuses when it is missing. Everything else the gate runs
  // reports itself skipped when its script is absent, which is the shape this fixture wants: rule 3 is the only rule
  // here that can refuse.
  fs.copyFileSync(path.join(root, 'scripts', 'prepush-check.sh'), path.join(work, 'scripts', 'prepush-check.sh'));
  fs.writeFileSync(path.join(work, 'scripts', 'check-bundles.sh'),
    '#!/bin/sh\necho "check-bundles: fixture tree, nothing to relink"\nexit 0\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'fixture base');
  git('push', '-q', 'origin', 'HEAD:refs/heads/main');
  git('fetch', '-q', 'origin');
  return { dir, work, git, base: git('rev-parse', 'HEAD').trim() };
}

// A patch module that names one file and no other: mkpatch's own shape, cut to what the gate reads.
function module(dir, names) {
  const p = path.join(dir, 'module.py');
  fs.writeFileSync(p, 'TARGET = ' + JSON.stringify(names) + '\n');
  return p;
}

function gate(fx, mod) {
  return spawnSync('sh', [path.join(fx.work, 'scripts', 'prepush-check.sh'), '--repo', fx.work, '--base', fx.base, mod], {
    cwd: fx.work,
    encoding: 'utf8',
    env: { ...process.env, VP_EXPECT_EMAIL: 'test@example.invalid', PREPUSH_SKIP_STATIC: '1' },
  });
}

// 1. a declared file that gains a line passes: the check is about authorship, not about additions as such
{
  const fx = fixture();
  fs.appendFileSync(path.join(fx.work, 'README.md'), 'a line the patch declares\n');
  const r = gate(fx, module(fx.dir, 'README.md'));
  assert.equal(r.status, 0, 'a declared file that gains a line passes the gate: ' + r.stdout + r.stderr);
  console.log('PASS a file the patch names may gain a line');
}

// 2. an undeclared file that gains a line refuses, in the gate's own sentence - the case that walked through before
{
  const fx = fixture();
  fs.appendFileSync(path.join(fx.work, 'README.md'), 'a line no patch carries\n');
  const r = gate(fx, module(fx.dir, 'index.html'));
  assert.equal(r.status, 1, 'an undeclared file that only gains a line is refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'the refusal is the changed-set sentence: ' + r.stderr);
  assert.match(r.stderr, /^ {2}README\.md$/m, 'the refusal names the file: ' + r.stderr);
  console.log('PASS an undeclared file that gains a line is refused, and the refusal names it');
}

// 3. and the case rule 3 always caught still refuses: an undeclared file that loses a line
{
  const fx = fixture();
  fs.writeFileSync(path.join(fx.work, 'README.md'), '# fixture\n\nsecond line\n');
  const r = gate(fx, module(fx.dir, 'index.html'));
  assert.equal(r.status, 1, 'an undeclared file that loses a line is still refused: ' + r.stdout + r.stderr);
  assert.match(r.stderr, /your worktree has changes this patch did not make/, 'the same sentence as the added-line case: ' + r.stderr);
  console.log('PASS an undeclared file that loses a line is still refused');
}

// 4. and a path written the way the diff printed it is the same file: ./README.md declares README.md
{
  const fx = fixture();
  fs.appendFileSync(path.join(fx.work, 'README.md'), 'a line the patch declares, named the diff way\n');
  const r = gate(fx, module(fx.dir, './README.md'));
  assert.equal(r.status, 0, 'a leading ./ in the declaration names the same file: ' + r.stdout + r.stderr);
  console.log('PASS a declaration written ./README.md covers README.md');
}

console.log('PASS the gate refuses a changed file no patch declares, whether its lines went in or came out');
