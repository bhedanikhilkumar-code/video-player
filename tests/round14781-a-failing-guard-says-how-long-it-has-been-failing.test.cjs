// Round ROUNDNUM (w22), from main: a failing guard says how long it has been failing. A single day's record cannot tell a guard
// that went red this morning from one that has been red for a week, and the week-old one is the fleet's most expensive item - it
// blocks landings every time a lane's slice picks it up, and nobody is looking at it any more.
//
// scripts/sweep-record.py reads the earlier day files in the same directory and gives every failing guard red_since: the first day
// of the run of failures it is in. A day it did not run is not evidence either way and is stepped over; a day it ran and passed
// ends the run. Both cases are pinned here, because a streak that ignores a passing day would call a fixed guard red for ever.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'red-since-'));
const out = path.join(tmp, 'sweeps');
fs.mkdirSync(out, { recursive: true });

const day = (date, rows) => fs.writeFileSync(path.join(out, date + '.json'),
  JSON.stringify({ date, guards: rows.map(([file, status]) => ({ file, kind: 'node', status, seconds: 1 })), totals: {} }, null, 2));
day('2026-12-24', [['tests/old.test.cjs', 'fail'], ['tests/fixed.test.cjs', 'fail']]);
day('2026-12-25', [['tests/old.test.cjs', 'fail'], ['tests/fixed.test.cjs', 'fail']]);
day('2026-12-26', [['tests/old.test.cjs', 'fail'], ['tests/fixed.test.cjs', 'pass']]);

const results = path.join(tmp, 'results');
fs.mkdirSync(path.join(results, 'node-0'), { recursive: true });
fs.writeFileSync(path.join(results, 'node-0', 'results.json'), JSON.stringify([
  { file: 'tests/old.test.cjs', exit_code: 1, status: 'fail', seconds: 2 },
  { file: 'tests/fixed.test.cjs', exit_code: 1, status: 'fail', seconds: 2 },
  { file: 'tests/new.test.cjs', exit_code: 0, status: 'pass', seconds: 2 },
]));

execFileSync('python3', [path.join(root, 'scripts', 'sweep-record.py'),
  '--results', results, '--out', out, '--date', '2026-12-27'], { cwd: root, encoding: 'utf8', timeout: 60000 });
const record = JSON.parse(fs.readFileSync(path.join(out, '2026-12-27.json'), 'utf8'));
const by = (f) => record.guards.find((g) => g.file === f);

assert.equal(by('tests/old.test.cjs').red_since, '2026-12-24',
  'a guard red every day it ran is red since the first of them, across a day it did not run: ' + JSON.stringify(by('tests/old.test.cjs')));
assert.equal(by('tests/fixed.test.cjs').red_since, '2026-12-27',
  'a guard that passed yesterday is red since today, not since the last time it broke: ' + JSON.stringify(by('tests/fixed.test.cjs')));
assert.equal(by('tests/new.test.cjs').red_since, undefined,
  'a guard that passed carries no red_since at all: ' + JSON.stringify(by('tests/new.test.cjs')));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS a failing guard says how long it has been failing, and a passing day ends the run');
