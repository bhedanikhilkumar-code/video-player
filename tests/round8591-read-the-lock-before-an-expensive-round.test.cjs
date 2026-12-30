// Round 8591 (worker 4, from main through w12's three aborts and w9's eight attempts in an hour). The cheapest thing a lane can do
// about a queue is not join it: one `git ls-remote` on the lock ref, before an expensive round starts, says whether anyone holds it.
// w12 did that and it is the only thing that worked tonight; a lane that skips it spends its gate and then waits for a queue it could
// have avoided.
//
// Presence check over the page, and the command is exercised against the real remote so the rule is not quoting a command that does
// not work.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

assert.match(page, /Read the lock before you start, and do not start behind a holder/, 'the page says to look first');
assert.match(page, /git ls-remote origin refs\/locks\/land/, 'and gives the command');
assert.match(page, /A sha means someone holds it/, 'and how to read the answer');
assert.match(page, /an empty answer is the good one/, 'including the case that reads backwards');

// The command works, and its shape is what the page says: a sha and the ref when held, nothing when not.
const out = execFileSync('git', ['ls-remote', 'origin', 'refs/locks/land'], { cwd: root, encoding: 'utf8' }).trim();
if (out) {
  assert.match(out, /^[0-9a-f]{40}\trefs\/locks\/land$/, 'a held lock reads as a sha and the ref: ' + JSON.stringify(out));
} else {
  assert.equal(out, '', 'an unheld lock reads as nothing at all');
}

console.log('round8591: the page says to read the lock before starting, with a command that works');
