// Round 13662 (w4): the ledger row for 13653 names the round that landed, not the one before it.
//
// rounds/NUMBERS.md says "| 13653 | w4 | 2026-12-23 | Round 13653 (w4): the lock hold cannot be swallowed |" - 13652's subject
// with 13653's number, because the prep that wrote the row was cloned from 13652's kit and kept its title string. The round
// itself landed correctly; the record of it is wrong, and a record that misnames a round is the same defect as a line that says a
// merge landed when it did not.
//
// This asserts the state on disk, not a sentence: the 13653 row carries the budget round's subject, and the row before it still
// carries its own - a correction that quietly rewrote the neighbour would be a worse defect than the one being fixed.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const ledger = fs.readFileSync(path.join(root, 'rounds', 'NUMBERS.md'), 'utf8');
const rowFor = (n) => {
  const rows = ledger.split('\n').filter((l) => new RegExp('^\\| ' + n + ' \\|').test(l));
  assert.equal(rows.length, 1, 'the ledger has ' + rows.length + ' rows for ' + n + ', not one');
  return rows[0];
};

// 1. The row names its own round.
const row = rowFor(13653);
assert.match(row, /Round 13653 \(w4\): the budget pre-check reads the budget that is enforced/,
  'row 13653 does not name the round that landed: ' + row);
assert.doesNotMatch(row, /the lock hold cannot be swallowed/,
  'row 13653 still carries the previous round\'s subject: ' + row);

// 2. ACCEPT: the correction did not touch the row it was cloned from.
const prev = rowFor(13652);
assert.match(prev, /Round 13652 \(w4\): the lock hold cannot be swallowed/,
  'row 13652 lost its own subject to the correction: ' + prev);

// 3. The table is still a table: every numbered row keeps its four separators, and none were lost.
const rows = ledger.split('\n').filter((l) => /^\| \d+ \|/.test(l));
assert.ok(rows.length > 100, 'the ledger lost its rows: ' + rows.length);
for (const r of rows) {
  assert.equal((r.match(/\|/g) || []).length, 5, 'a ledger row is not five separators (four cells): ' + r);
}
// The numbers are not asserted ascending: the ledger carries out-of-order rows from earlier repairs (11144 before 8994), and a
// guard that insists on order would fail on the file rather than on the change - which is what this guard did on its first run.

console.log('PASS row 13653 names its own round, its neighbour is untouched, and every row still has its four cells');
