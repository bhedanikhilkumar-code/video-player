// Round 13124 (w4): a lane note that grew a section must raise its row in the index, in the same commit.
//
// The drift: a lane appends `## ` sections to its own note and does not raise that file's row in docs/lane-notes.md, and no
// landing touches the index - so round13063, the guard that recounts them, never runs on the change that caused it. w19
// recounted 28 sections across seven files; within the hour it was five more across three files, caught by whoever ran the
// guard next rather than by the landing that caused it.
//
// The index states a count per file, so the check has a number on both sides. This drives land.lane_note_row_problems on a
// real repository: it appends a section to a note whose row says 2 and requires the refusal to name 3 and 2, then raises the
// row and requires no refusal, then touches an unrelated file and requires no refusal - so the check cannot pass by refusing
// every lane-note change.
// GUARD-BUDGET: 30 s - a fixture repo, two commits, three calls into the function.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

const ID = { GIT_AUTHOR_NAME: 'guard', GIT_AUTHOR_EMAIL: 'g@example.invalid',
             GIT_COMMITTER_NAME: 'guard', GIT_COMMITTER_EMAIL: 'g@example.invalid' };
const fx = fixtureRepo();
const git = (...a) => execFileSync('git', a, { cwd: fx.dir, encoding: 'utf8', env: { ...process.env, ...ID } }).trim();
const NOTE = 'docs/lane-notes/zz-probe.md';
const INDEX = 'docs/lane-notes.md';
const notePath = path.join(fx.dir, NOTE);
const indexPath = path.join(fx.dir, INDEX);

// the base: a note with two sections and a row that says two
fs.writeFileSync(notePath, '## one\n\nfirst\n\n## two\n\nsecond\n');
const index0 = fs.readFileSync(indexPath, 'utf8');
const row = '| [zz-probe.md](lane-notes/zz-probe.md) | 2 | A probe lane. |\n';
assert.ok(index0.includes('| --- | --- | --- |\n'), 'the index table is where this guard thinks it is');
fs.writeFileSync(indexPath, index0.replace('| --- | --- | --- |\n', '| --- | --- | --- |\n' + row));
git('add', NOTE, INDEX);
git('commit', '-q', '-m', 'the base: a note with two sections and a row that says two');
const base = git('rev-parse', 'HEAD');

const drive = (files) => {
  const script = [
    'import sys, json',
    "sys.path.insert(0, 'scripts')",
    'import land',
    'problems = land.lane_note_row_problems(' + JSON.stringify(fx.dir) + ', ' + JSON.stringify(base) + ', ' + JSON.stringify(files) + ')',
    "print(json.dumps({'problems': problems, 'said': [land.lane_note_row_sentence(p) for p in problems]}))",
  ].join('\n');
  // the CODE under test is the caller's land.py, the REPO under test is the fixture: cwd is the tree the function comes from
  return JSON.parse(execFileSync('python3', ['-c', script], { cwd: path.resolve(__dirname, '..'), encoding: 'utf8' }).trim().split('\n').pop());
};

// 1. a section appended, the row left at 2
fs.writeFileSync(notePath, '## one\n\nfirst\n\n## two\n\nsecond\n\n## three\n\nthird\n');
const grew = drive([NOTE]);
assert.equal(grew.problems.length, 1, 'appending a section without raising the row is refused: ' + JSON.stringify(grew.problems));
assert.equal(grew.problems[0][2], 3, 'the refusal knows the file now carries three sections: ' + JSON.stringify(grew.problems[0]));
assert.equal(grew.problems[0][3], 2, 'and that the index still says two: ' + JSON.stringify(grew.problems[0]));
// Round __ROUND__ (w4), from main: 13870 rewrote this sentence to name the fact it rests on - the index is not among the round's
// declared files - with the base and all three numbers. The guard pinned the old wording and went red on a refusal that had already
// been fixed. What it pins now is what the sentence has to carry, in the order it now carries it.
assert.match(grew.said[0], /is not among this round's declared files/,
  'and names the missing declaration: ' + grew.said[0]);
assert.match(grew.said[0], /carried 2 section\(s\) at no base given/,
  'and what the file carried at the base: ' + grew.said[0]);
assert.match(grew.said[0], /carries 3 now/, 'and what it carries now: ' + grew.said[0]);
assert.match(grew.said[0], /the row states 2/, 'and what the row states: ' + grew.said[0]);
assert.match(grew.said[0], /Add docs\/lane-notes\.md to the round's file list and put 3 in that row/,
  'and names the two things to do: ' + grew.said[0]);

// 2. the row raised in the same change
fs.writeFileSync(indexPath, fs.readFileSync(indexPath, 'utf8').replace('| 2 | A probe lane. |', '| 3 | A probe lane. |'));
assert.deepEqual(drive([NOTE, INDEX]).problems, [],
  'raising the row in the same landing is accepted');

// 3. an unrelated file, and a lane note that did not grow
assert.deepEqual(drive(['index.html']).problems, [], "a file that is not a lane note is nobody's row");
fs.writeFileSync(notePath, '## one\n\nfirst\n\n## two\n\nsecond and a half\n');
assert.deepEqual(drive([NOTE]).problems, [], 'a note edited without a new section needs no row change');

fx.cleanup();

// and it has to be WIRED: the function is only a guard if a landing that grows a note without raising its row is refused by it.
// A function with no caller is a guard nobody runs, which is the drift this round exists to close.
const src = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'land.py'), 'utf8');
assert.match(src, /for _note in lane_note_row_problems\(root, base, touched\):/,
  'preflight asks the check, so the refusal fires before the gate and in --check-only too');
assert.match(src, /stop\(2, lane_note_row_sentence\(_note, base, touched\)/,
  'and refuses with the sentence that names both numbers, given the base and the file list it compared');

console.log('round13124: a lane note that grows a section must raise its row, and the refusal names both numbers');
