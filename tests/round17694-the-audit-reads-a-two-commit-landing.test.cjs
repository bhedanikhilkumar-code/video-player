// Round 17694 (w4): the ledger audit reads a landing that took two commits.
//
// Measured on main: round 17662 landed as two commits, and both of its subjects and the merge subject are shaped
// "Round 17662 (w4), 2 of 2: <title>". round_parts() wants the colon straight after the parenthetical, so it read all
// three as unnamed and the audit printed "1 merge(s) since 2026-12-17 name no round number at all: 26d84dba" about a
// landing whose ledger row was there. The fix accepts an optional ", K of N" after the parenthetical. The rule that a
// landing's number is the first thing its subject says stays, so prose that merely mentions a round still names nothing -
// the last two assertions are the ones that would catch a widened read.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const TITLE = 'the finish reuses the gate sample on the tree the gate measured';

function parts(subjects) {
  const code = 'import json, sys, importlib.util\n' +
    'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
    'm = importlib.util.module_from_spec(spec)\n' +
    'spec.loader.exec_module(m)\n' +
    'print(json.dumps([m.round_parts(s) for s in sys.argv[2:]]))\n';
  const out = execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')].concat(subjects),
    { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
  return JSON.parse(out.trim().split('\n').pop());
}

// a two-commit landing names its round in all three places, and none of them used to read
const twoCommit = parts([
  'Round 17662 (w4), 2 of 2: ' + TITLE,
  'Merge pull request: Round 17662 (w4), 2 of 2: ' + TITLE,
  'Round 17662 (w4): ' + TITLE,
]);
assert.deepEqual(twoCommit[0], ['17662', 'w4', TITLE],
  'a round commit that says which of its commits it is still names its round: ' + JSON.stringify(twoCommit[0]));
assert.deepEqual(twoCommit[1], ['17662', 'w4', TITLE],
  'and so does the merge that carries it: ' + JSON.stringify(twoCommit[1]));
assert.deepEqual(twoCommit[2], ['17662', 'w4', TITLE],
  'the single-commit shape keeps reading as it did: ' + JSON.stringify(twoCommit[2]));

// the two refusals that keep the widened read honest: prose that mentions a round is not a landing
const prose = parts([
  'sweep commit: 9017: 1 toast(s) not guarded',
  'round9692: a lock this landing holds goes back',
  'A repair of the rows the audit could not read (17662)',
]);
assert.equal(prose[0], null, 'a subject that only mentions a number mid-sentence names no round: ' + JSON.stringify(prose[0]));
assert.equal(prose[1], null, 'a lower-case round9692 with no space still names nothing: ' + JSON.stringify(prose[1]));
assert.equal(prose[2], null, 'and a parenthetical number later in the subject is prose, not a landing: ' + JSON.stringify(prose[2]));

// and the corpus this was found in: every subject on main that says which of its commits it is, reads as a round
const log = execFileSync('git', ['log', 'origin/main', '--since=2026-12-17', '--format=%s'],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).split('\n');
const shaped = log.filter((s) => /,\s*\d+\s+of\s+\d+:/.test(s) && /^(?:Merge pull request:\s*)?(?:Round\s+)?\d{4,6}\s*\(/.test(s));
assert.ok(shaped.length >= 1, 'main carries at least one landing shaped this way, so the check is not empty: ' + shaped.length);
const read = parts(shaped);
const missed = shaped.filter((s, i) => !read[i]);
assert.deepEqual(missed, [], 'every landing on main that says which of its commits it is reads as its round: '
  + JSON.stringify(missed.map((s) => s.slice(0, 80))));
console.log('read ' + read.length + ' shaped subject(s) on main: '
  + JSON.stringify(read.map((r) => r && r[0])));
