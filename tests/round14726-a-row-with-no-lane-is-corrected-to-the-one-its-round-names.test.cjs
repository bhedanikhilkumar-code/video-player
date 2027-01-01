// Round ROUNDNUM (w22), from main: a row the hole-filler wrote with no lane is a hole the fill cannot see, because gap_rows
// skips a number the ledger already has - so it stays "?" for ever unless a round declares REPLACED_ROWS by hand, which is a
// chase nobody wins (14663, 14678, 14692 and 14712 were all that same chase).
//
// gap_row_fixes is the second half: when the round's own commit names a lane, the row the ledger already has is corrected in the
// same write that fills the holes. Two cases, and the second is the one that keeps it honest: a round whose commit touched no
// lane note keeps its "?", because a guess in the ledger is worse than a gap that says so.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import sys, datetime
sys.path.insert(0, 'scripts')
import land
day = datetime.datetime(2026, 12, 27, 12, 0, tzinfo=land.IST).timestamp()
ledger = ("| number | lane | date | round |\\n"
          "| --- | --- | --- | --- |\\n"
          "| 14692 | ? | 2026-12-27 | Round 14692: the practice loop box says the repeat finished |\\n"
          "| 999999 | ? | 2026-12-27 | Round 999999: a round no lane note carries |\\n")
subjects = ("%d Round 14692: the practice loop box says the repeat finished\\n"
            "%d Round 999999: a round no lane note carries\\n") % (day, day)
fixes = land.gap_row_fixes(subjects, ledger, lane_for=lambda n: land.lane_of_round('.', n))
print(fixes.get('14692', 'NONE'))
print(fixes.get('999999', 'NONE'))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('land.py could not be asked for the corrections: ' + (e.stderr || e.message));
}
const [fixed, kept] = out.trim().split('\n');
assert.match(fixed, /^\| 14692 \| w15 \| 2026-12-27 \|/,
  'a row the hole-filler wrote with no lane is corrected to the lane the round itself names: ' + fixed);
assert.equal(kept, 'NONE',
  'and a round whose commit touched no lane note keeps its "?" - a guess in the ledger is worse than a gap that says so: ' + kept);
console.log('PASS a "?" row is corrected to the lane its round names, and stays "?" when no lane can be derived (' + fixed.trim() + ')');
