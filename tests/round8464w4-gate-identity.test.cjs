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

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
