// GUARD-NEEDS-LANDING: it runs a whole landing against the stub and needs it to reach its finish line
// Round 13138 (w4), from main: the sentence above the index rows is computed from those rows in the commit that moves a
// row, and a landing refuses when the sentence is absent or stated twice.
//
// 13124 taught the landing to refuse a lane note that grew a section without its row being raised, and the row is written by
// the prep. The sentence above the rows makes a second claim - the sum of those numbers - and nothing wrote that one: a lane
// raises its row by one and the index goes on claiming the old total. w19's 13137 corrected the number once by hand. This
// round is the mechanism, so the guard has to prove it where it happens: a whole landing against the stub, in the fixture
// repo, and the bytes the commit carried.
// GUARD-BUDGET: 90 s - one whole landing against the stub, plus three direct calls on the real function. Measured alone.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ROOT = path.resolve(__dirname, '..');
const NUMBER = '99138';
const ROWS = '| [a.md](lane-notes/a.md) | 2 | one |\n| [b.md](lane-notes/b.md) | 3 | two |\n';
const SENTENCE = (n) => 'The rows above sum to ' + n + ' sections, and that is this line\'s only claim: it is the sum of the row numbers.';
const INDEX = (sentences) => '# Lane notes\n\n| Note | Sections | What it covers |\n| --- | --- | --- |\n' + ROWS + '\n'
  + sentences.map(SENTENCE).join('\n') + '\n';

function writeIndex(dir, sentences) {
  fs.mkdirSync(path.join(dir, 'docs', 'lane-notes'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'docs', 'lane-notes.md'), INDEX(sentences));
  fs.writeFileSync(path.join(dir, 'docs', 'probe.md'), 'a probe line\n');
}

// 1. A whole landing, against the stub, that raises a row and states the old total.
function landing(stated) {
  const fx = fixtureRepo();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13138-'));
  const msg = path.join(dir, 'm.txt'), title = path.join(dir, 't.txt'), body = path.join(dir, 'b.txt'), mod = path.join(dir, 'mod.py');
  fs.writeFileSync(msg, 'Round ' + NUMBER + ' (w4): the index total is computed from its rows\n');
  fs.writeFileSync(title, 'Round ' + NUMBER + ' (w4): the index total is computed from its rows\n');
  fs.writeFileSync(body, 'probe\n');
  writeIndex(fx.dir, stated);
  execFileSync('python3', ['scripts/mkpatch.py', mod, fx.head, 'docs/lane-notes.md', 'docs/probe.md', 'rounds/NUMBERS.md'], { cwd: fx.dir });
  const out = fx.run(['--branch', 'w4/' + NUMBER + '-total', '--base', fx.head, '--lane', 'w4',
    '--message-file', msg, '--title-file', title, '--body-file', body,
    '--files', 'docs/lane-notes.md', 'docs/probe.md', '--patch', mod, '--no-prep']);
  return { fx, out: (out.stdout || '') + (out.stderr || ''), dir };
}

function committedIndex(fx) {
  const call = fx.calls().filter((c) => String(c.path).endsWith('/graphql')).pop();
  assert.ok(call, 'the commit went through graphql');
  const additions = ((call.body || {}).variables || {}).input?.fileChanges?.additions
    || ((call.body || {}).input || {}).fileChanges?.additions || [];
  const hit = additions.filter((a) => a.path === 'docs/lane-notes.md').pop();
  assert.ok(hit, 'the commit carries the index: ' + JSON.stringify(additions.map((a) => a.path)));
  return Buffer.from(hit.contents, 'base64').toString('utf8');
}

const fixed = landing([4]);
try {
  // Round (lane w11): the lander's finish line is "MERGED PR #<n> base=... commit=... merge=...", not the older
  // "LANDED commit=", so this assertion went red on the format alone and took every tooling round's gate with it. It
  // reads the line the lander prints now, and still demands the commit it merged.
  assert.match(fixed.out, /MERGED PR #\d+ .*commit=[0-9a-f]{7,}/,
    'the landing reached its finish line: ' + fixed.out.slice(-700));
  const carried = committedIndex(fixed.fx);
  assert.match(carried, /The rows above sum to 5 sections/,
    'the commit carries the total its own rows make (2 + 3), not the 4 the sentence said when the landing started: '
    + carried.slice(0, 400));
  assert.match(fixed.out, /the index total said 4 and its rows sum to 5/,
    'and the landing said what it moved: ' + fixed.out.slice(-500));
} finally {
  try { fixed.fx.cleanup(); } catch (e) { /* already gone */ }
  try { fs.rmSync(fixed.dir, { recursive: true, force: true }); } catch (e) { /* already gone */ }
}

// 2-4. The refusals and the quiet case, through the real function.
function settle(sentences, commit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13138-'));
  writeIndex(dir, sentences);
  const script = [
    'import json, sys',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'try:',
    "    r = land.settle_lane_note_total(sys.argv[1], ['docs/lane-notes.md'], commit=(sys.argv[2] == '1'))",
    "    print(json.dumps({'ok': True, 'result': r}))",
    'except SystemExit as e:',
    "    print(json.dumps({'ok': False, 'code': e.code}))",
  ].join('\n');
  const out = execFileSync('python3', ['-c', script, dir, commit ? '1' : '0'], { cwd: ROOT, encoding: 'utf8' });
  const last = JSON.parse(out.trim().split('\n').pop());
  const text = fs.readFileSync(path.join(dir, 'docs', 'lane-notes.md'), 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  return { ...last, out, text };
}

const absent = settle([], true);
assert.equal(absent.ok, false, 'a landing with no total sentence refuses rather than inventing one: ' + absent.out.slice(-300));
assert.match(absent.out, /carries no "The rows above sum to N sections" sentence/, 'and says which sentence is missing');

const twice = settle([4, 5], true);
assert.equal(twice.ok, false, 'two total sentences refuse, because there is no one number to move: ' + twice.out.slice(-300));
assert.match(twice.out, /states its total 2 times/, 'and says how many it found');

const quiet = settle([5], true);
assert.equal(quiet.ok, true, 'a total that already matches its rows lands without a word about it: ' + quiet.out.slice(-300));
assert.deepEqual(quiet.result, [5, 5], 'and answers both numbers: ' + JSON.stringify(quiet.result));
assert.match(quiet.text, /The rows above sum to 5 sections/, 'and leaves the sentence exactly as it was');
assert.match(quiet.out, /already says 5/, 'and says so once: ' + quiet.out.slice(-200));

const stack = settle([4], false);
assert.equal(stack.ok, false, 'a stack cannot move a precomputed blob, so a drift there refuses instead: ' + stack.out.slice(-300));
assert.match(stack.out, /a stack commits from precomputed blobs/, 'and says why');

console.log('PASS the index total is recomputed from the rows in the commit that moves one, and a missing or doubled sentence refuses');
