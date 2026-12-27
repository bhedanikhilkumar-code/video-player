// Round 14982 (w12): a busy tree is retried, and a real refusal is not.
//
// Measured on 2026-12-27: four guards that build tests/fixture-repo.cjs went red with `Error: Command failed: git reset -q
// --hard main` while a landing ran in the same tree, and passed at the same sha minutes later when nothing else had it - git
// packs in the background and the pack holds the tree. The fixture now retries that reset while the refusal says the tree is
// busy, and this pins the behaviour at the helper rather than by racing a pack: a busy refusal is retried, a refusal that
// says anything else is raised at once, and a tree that stays busy still fails rather than hanging.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { retryBusy } = require('./fixture-repo.cjs');

assert.equal(typeof retryBusy, 'function', 'the fixture exports the retry it uses, so a guard can hold it still');

let calls = 0;
const value = retryBusy(() => { calls += 1; return 'ok'; }, 4, 10);
assert.equal(value, 'ok', 'a call that works returns its value');
assert.equal(calls, 1, 'and it is not repeated: ' + calls);

calls = 0;
const third = retryBusy(() => {
  calls += 1;
  if (calls < 3) throw new Error("Command failed: git reset -q --hard main\nfatal: Unable to create '/repo/.git/index.lock': File exists.");
  return calls;
}, 4, 10);
assert.equal(third, 3, 'a busy tree is retried until it answers: ' + third);
assert.equal(calls, 3, 'and it stops as soon as it does: ' + calls);

calls = 0;
assert.throws(
  () => retryBusy(() => { calls += 1; throw new Error('Command failed: git reset -q --hard main\nfatal: not a git repository'); }, 4, 10),
  /not a git repository/,
  'a refusal that is not about a busy tree is raised as it stands'
);
assert.equal(calls, 1, 'and it is not retried, because retrying it would only hide it: ' + calls);

calls = 0;
assert.throws(
  () => retryBusy(() => { calls += 1; throw new Error("fatal: Unable to create '/repo/.git/index.lock': File exists."); }, 3, 10),
  /index\.lock/,
  'a tree that stays busy still fails, and fails with the reason'
);
assert.equal(calls, 3, 'after the attempts it was given, not more: ' + calls);

const fixture = fs.readFileSync(path.join(root, 'tests', 'fixture-repo.cjs'), 'utf8');
assert.ok(/retryBusy\(\(\) => git\('reset'/.test(fixture), 'the reset the fixture builds with is the retried one');
assert.ok(/module\.exports = \{[^}]*retryBusy/.test(fixture), 'and it is exported, so this guard is not reading a private');

console.log('ok: busy retried to the third attempt, a real refusal raised once, a stuck tree failed after 3 attempts, and the fixture reset goes through it');
