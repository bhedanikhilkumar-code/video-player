// Round ROUNDNUM (w22), from main: land.py fills a ledger row for every landed round it has none of, and it wrote the lane "?"
// whenever the subject carried none. Two rows on main are in that state (14663, 14678) and 14683 had no row at all - a record
// that says a round landed and cannot say who landed it.
//
// The lane is not missing from the record, only from the subject: every lane writes its own note under docs/lane-notes/, and the
// round's own commit lists the one it touched. This drives land.py's own gap_rows against this repository, so it reads the real
// commits: 14678's row must come out w17, and a round no lane note carries must still come out "?" rather than a guess.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import sys, datetime
sys.path.insert(0, 'scripts')
import land
day = datetime.datetime(2026, 12, 27, 12, 0, tzinfo=land.IST).timestamp()
ledger = "| number | lane | date | round |\\n| --- | --- | --- | --- |\\n| 1 | w1 | 2026-12-27 | seed |\\n"
named = "%d Round 14678: the storage card's sentence follows a language switch\\n" % day
unnamed = "%d Round 999999: a round no lane note carries\\n" % day
rows = land.gap_rows(named, ledger, lane_for=lambda n: land.lane_of_round('.', n))
print(rows[0] if rows else 'NONE')
rows2 = land.gap_rows(unnamed, ledger, lane_for=lambda n: land.lane_of_round('.', n))
print(rows2[0] if rows2 else 'NONE')
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
} catch (e) {
  assert.fail('land.py could not be asked for the row: ' + (e.stderr || e.message));
}
const [named, unnamed] = out.trim().split('\n');
assert.ok(named && named !== 'NONE', 'gap_rows wrote a row for a landed round the ledger has none of: ' + out);
assert.match(named, /^\| 14678 \| w17 \| 2026-12-27 \|/,
  'the row carries the lane the round itself names, read from the lane note its commit touched: ' + named);
assert.match(unnamed, /^\| 999999 \| \? \|/,
  'and a round whose commit touched no lane note still gets "?", which is the honest answer rather than a guess: ' + unnamed);
console.log('PASS the ledger fills a hole with the lane the round itself names (' + named.trim() + ')');
