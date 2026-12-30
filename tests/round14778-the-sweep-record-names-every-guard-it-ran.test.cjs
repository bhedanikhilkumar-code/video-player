// Round ROUNDNUM (w22), from main: the sweep leaves a record the repository keeps. ci-regressions.py writes
// test-results/<kind>-<shard>/results.json on the box that ran it, and that dies with the box - so a lane that needs the
// red-on-main list has to run thousands of guards again. scripts/sweep-record.py collects those shard files into
// docs/sweeps/YYYY-MM-DD.json: guard name, kind, pass/fail/skip and seconds.
//
// Three things are pinned here, and the middle one is the one that matters: a guard that appears in two shards keeps the WORSE
// result, because a pass beside a fail is a fail until somebody explains it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-record-'));
const shard = (name, rows) => {
  fs.mkdirSync(path.join(tmp, name), { recursive: true });
  fs.writeFileSync(path.join(tmp, name, 'results.json'), JSON.stringify(rows, null, 2) + '\n');
};
shard('node-0', [
  { file: 'tests/a.test.cjs', exit_code: 0, status: 'pass', seconds: 1.5 },
  { file: 'tests/b.test.cjs', exit_code: 1, status: 'fail', seconds: 2.5 },
]);
shard('node-1', [
  { file: 'tests/a.test.cjs', exit_code: 1, status: 'fail', seconds: 3.5 },
  { file: 'tests/c.test.cjs', exit_code: 0, status: 'skip', seconds: 0.1 },
]);

const out = path.join(tmp, 'out');
const said = execFileSync('python3', [path.join(root, 'scripts', 'sweep-record.py'),
  '--results', tmp, '--out', out, '--date', '2026-12-27'], { cwd: root, encoding: 'utf8', timeout: 60000 });

const file = path.join(out, '2026-12-27.json');
assert.ok(fs.existsSync(file), 'the day file is written where --out says: ' + said);
const record = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(record.date, '2026-12-27', 'the record carries the day it is about');
assert.deepEqual(record.guards.map((g) => g.file).sort(),
  ['tests/a.test.cjs', 'tests/b.test.cjs', 'tests/c.test.cjs'],
  'every guard that ran is named once: ' + JSON.stringify(record.guards));
const a = record.guards.find((g) => g.file === 'tests/a.test.cjs');
assert.equal(a.status, 'fail', 'a guard that passed in one shard and failed in another keeps the fail: ' + JSON.stringify(a));
assert.equal(a.seconds, 3.5, 'and the seconds belong to the result that was kept: ' + JSON.stringify(a));
assert.deepEqual(record.totals, { pass: 0, fail: 2, skip: 1 },
  'the totals count the guards that ran, not the rows in the shards: ' + JSON.stringify(record.totals));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('PASS the sweep record names every guard it ran, keeps the worse of two results, and counts them');
