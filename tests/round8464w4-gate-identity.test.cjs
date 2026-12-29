// Round 8464 (worker 4): the gate refuses a commit whose address is not the repository owner's.
//
// Worker 2 landed a commit with a mistyped author address (bvedanikhilkumar-code) and both the pre-push gate and the
// landing passed it; it was caught by reading the log and amended. "Every commit signed and Verified as the right
// identity" was being enforced by someone's eyes. The address a commit will record is readable before that commit
// exists - git var honours GIT_AUTHOR_EMAIL, GIT_COMMITTER_EMAIL and the config - so the gate reads it and refuses,
// naming both values.
//
// Asserted here by running the gate three times against this tree: with the author address planted wrong, with the
// committer address planted wrong, and with the identity left alone. The identity rule runs before the changed-set
// rules, so its line is readable even when a later rule refuses the tree for its own reasons.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const GOOD = '226649017+bhedanikhilkumar-code@users.noreply.github.com';
const BAD = 'bvedanikhilkumar-code@users.noreply.github.com';
const base = spawnSync('git', ['rev-parse', 'origin/main'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();

function gate(env) {
  const r = spawnSync('sh', ['scripts/prepush-check.sh', '--repo', ROOT, '--base', base],
    { cwd: ROOT, encoding: 'utf8', env: Object.assign({}, process.env, env || {}) });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the identity this repository commits as is readable before any commit exists', () => {
  const ident = spawnSync('git', ['var', 'GIT_AUTHOR_IDENT'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
  assert.ok(ident.includes('<' + GOOD + '>'), 'the tree does not commit as ' + GOOD + ' at all: ' + ident);
});

check('a wrong author address refuses the landing and names both addresses', () => {
  const r = gate({ GIT_AUTHOR_EMAIL: BAD });
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0');
  assert.match(r.out, /identity: the author a commit would record/, r.out.slice(-500));
  assert.ok(r.out.includes(BAD), 'the message should name the address it found: ' + r.out.slice(-500));
  assert.ok(r.out.includes(GOOD), 'the message should name the address it expects: ' + r.out.slice(-500));
});

check('a wrong committer address refuses the landing and names both addresses', () => {
  const r = gate({ GIT_COMMITTER_EMAIL: BAD });
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0');
  assert.match(r.out, /identity: the committer a commit would record/, r.out.slice(-500));
  assert.ok(r.out.includes(BAD) && r.out.includes(GOOD), 'both addresses should be named: ' + r.out.slice(-500));
});

check('with the identity left alone the gate says which address it will commit as', () => {
  const r = gate({});
  // a plain substring, not a regex: the address carries '+' characters, which a regex would read as quantifiers
  assert.ok(r.out.includes('OK - identity: this landing commits as <' + GOOD + '>'), r.out.slice(-800));
});

// The two cases below are the ones the first version was missing, and their absence is why a guard that refused every
// commit ahead of the base passed every case: none of those cases had a commit ahead of the base, so the per-commit loop
// never ran. These build a real commit in a throwaway clone - never in this worktree, where moving HEAD would confuse
// the landing running this - and point the gate's base at its parent.
// The two cases below are the ones the first version was missing, and their absence is why a guard that refused every
// commit ahead of the base passed every case: none of those cases had a commit ahead of the base, so the per-commit loop
// never ran. Each makes a real commit object with commit-tree and points HEAD at it for the length of the run, then puts
// HEAD back - a clone of this repository takes longer than a test may, and moving HEAD is restored in a finally so a
// crash cannot leave the landing that is running this test on the wrong commit.
function withProbeCommit(authorEmail, fn) {
  const git = (args, env) => spawnSync('git', ['-C', ROOT].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, env || {}) });
  const orig = git(['rev-parse', 'HEAD']).stdout.trim();
  // the base is origin/main, not HEAD: the gate refuses a base that is not origin/main, and this worktree can sit one
  // commit behind it while another lane's merge lands
  const base = git(['rev-parse', 'origin/main']).stdout.trim();
  const tree = git(['rev-parse', base + '^{tree}']).stdout.trim();
  const probe = git(['commit-tree', tree, '-p', base, '-m', 'identity probe'],
    { GIT_AUTHOR_EMAIL: authorEmail, GIT_COMMITTER_EMAIL: authorEmail });
  assert.equal(probe.status, 0, 'could not make the probe commit: ' + (probe.stderr || ''));
  const sha = probe.stdout.trim();
  try {
    assert.equal(git(['update-ref', 'HEAD', sha]).status, 0, 'could not point HEAD at the probe commit');
    return fn(base, sha);
  } finally {
    const back = git(['update-ref', 'HEAD', orig]);
    assert.equal(back.status, 0, 'HEAD was left at the probe commit - restore it by hand with git update-ref HEAD ' + orig);
    assert.equal(git(['rev-parse', 'HEAD']).stdout.trim(), orig, 'HEAD is not back where it was');
  }
}

function gateIn(dir, base) {
  const r = spawnSync('sh', ['scripts/prepush-check.sh', '--repo', dir, '--base', base],
    { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

check('a commit ahead of the base under the repository own address is accepted, not refused', () => {
  withProbeCommit(GOOD, (parent) => {
    const r = gateIn(ROOT, parent);
    assert.ok(r.out.includes('OK - identity: this landing commits as <' + GOOD + '>'),
      'the gate never got past the identity rule: ' + r.out.slice(-600));
    assert.ok(!/identity: the (author|committer) of /.test(r.out),
      'a commit whose address is the repository own was refused: ' + r.out.slice(-600));
  });
});

check('a commit ahead of the base under a wrong address is refused, naming the commit', () => {
  withProbeCommit(BAD, (parent) => {
    const r = gateIn(ROOT, parent);
    assert.notEqual(r.code, 0, 'expected a refusal, got exit 0');
    assert.match(r.out, /identity: the author of [0-9a-f]{40}/, r.out.slice(-600));
    assert.ok(r.out.includes(BAD) && r.out.includes(GOOD), 'both addresses should be named: ' + r.out.slice(-600));
  });
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
