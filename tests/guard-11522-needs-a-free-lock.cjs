// GUARD-BUDGET: 30 s
// Round 153xx (w13), from main and 11522's own flakiness: a guard that drives the real entry path must not be sampled inside a landing.
//
// 11522 runs the real entry path in a worktree of its own, and that path takes the landing lock. Inside a landing the lock is
// already held by the landing itself, so the guard skips ("SKIP the landing lock is held") or, when the lock is briefly free,
// measures a lock somebody else is about to take. Sampled into a landing it reads as a red the lane cannot explain - it blocked
// one of my own rounds tonight - and a skip is not a check either way.
//
// It carries GUARD-NEEDS-FREE-LOCK now, so the sample leaves it to the sweep. This guards that marker, because the guard's own
// behaviour cannot be staged without a landing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const rel = 'tests/round11522-the-real-entry-path-releases-the-lock.test.cjs';
const src = fs.readFileSync(path.join(root, rel), 'utf8');
const head = src.split('\n').slice(0, 8).join('\n');
assert.match(head, /GUARD-NEEDS-FREE-LOCK/,
  'the guard that drives the real entry path must carry GUARD-NEEDS-FREE-LOCK near the top, so the sample leaves it to the '
  + 'sweep instead of reading a held lock as its verdict: ' + head.slice(0, 400));

const land = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(land, /GUARD_NEEDS_FREE_LOCK = 'GUARD-NEEDS-FREE-LOCK'/,
  'and scripts/land.py must know the marker, or the line above is a comment nothing reads');

console.log('ok - the guard that drives the real entry path is marked as needing a free lock, and the runner reads that marker');
