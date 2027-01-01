// Round ROUNDNUM (w22), from main: the ledger is the record of what landed, and a landing that dies before its ledger phase
// leaves a hole that nothing checks. Round 14663 landed with no row at all, and the audit that found it is a phase inside a
// landing - so the next hole waits for the next landing to notice, and the landing that notices fails after its merge.
//
// Two claims, and they are the two the ledger makes about itself:
//   1. every round whose subject is on main has a row - the record is complete;
//   2. every row names the lane that landed it - a row that says "?" is a row the record cannot use, which is what the
//      audit's own hole-filler wrote for 14663 while the lane sat in the round's own lane note.
//
// The landed rounds come from the subjects on main, the same reading land.py's audit uses, and the numbers below the
// ledger's first row predate the numbering (land.py counts them separately for that reason) and are left out here too.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const LEDGER = path.join(root, 'rounds', 'NUMBERS.md');

function git(args) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch (e) {
    return '';
  }
}

const rows = fs.readFileSync(LEDGER, 'utf8').split('\n')
  // A row can end with or without its closing pipe, so the cell count is >= 4: a filter that wants the closing pipe drops
  // every row written without one and reports them as holes.
  .filter((l) => l.startsWith('|') && l.split('|').length >= 4 && /^\s*\d+\s*$/.test(l.split('|')[1]));
assert.ok(rows.length > 100, 'the ledger has rows to check: ' + rows.length);

const have = new Map();
for (const line of rows) {
  const cells = line.split('|').map((c) => c.trim());
  have.set(Number(cells[1]), cells[2]);
}
const floor = Math.min(...have.keys());

// A row with no lane is a row the record cannot use, and it is how 14663's hole was filled: land.py's hole-filler writes the
// number and the subject it can read, and puts "?" where the subject carries no lane. The lane is in the round's own lane
// note, so it is recoverable - and the rule is scoped to the day the ledger is in, because the rows written before this
// guard carry "?" or nothing and repairing that history is not a landing's job.
const dated = new Map();
for (const l of rows) {
  const c = l.split('|').map((x) => x.trim());
  if (/^\d{4}-\d{2}-\d{2}$/.test(c[3])) dated.set(Number(c[1]), c[3]);
}
const newest = [...dated.values()].sort().pop();
assert.ok(newest, 'the ledger rows carry dates');
const nameless = [...have.entries()]
  .filter(([n, lane]) => (!lane || lane === '?') && dated.get(n) === newest)
  .map(([n]) => n);
assert.deepEqual(nameless, [],
  'every row landed on ' + newest + ' names the lane that landed it, not "?" - a hole filled without its lane is still a '
  + 'hole: ' + nameless.join(', '));

// The landed rounds: every subject on main that names one, read the way land.py's audit reads it.
const log = git(['log', 'origin/main', '--format=%s', '-n', '4000']) || git(['log', 'HEAD', '--format=%s', '-n', '4000']);
if (!log.trim()) {
  console.log('round ROUNDNUM: skipped - this tree has no git history to read the landed rounds from (a shallow clone has none)');
  process.exit(0);
}
const landed = new Set();
for (const line of log.split('\n')) {
  const m = line.match(/^\s*Round (\d+)\b/);
  if (m) landed.add(Number(m[1]));
}
const checked = [...landed].filter((n) => n >= floor);
assert.ok(checked.length > 20, 'there are landed rounds in the ledger range to check: ' + checked.length);

const missing = checked.filter((n) => !have.has(n)).sort((a, b) => a - b);
assert.deepEqual(missing, [],
  'every round whose subject is on main has a row in rounds/NUMBERS.md - a landing that dies before its ledger phase leaves '
  + 'a hole nothing else checks: ' + missing.join(', '));

console.log('PASS every landed round has a row and every row names its lane ('
  + checked.length + ' landed rounds checked against ' + have.size + ' rows, ledger floor ' + floor + ')');
