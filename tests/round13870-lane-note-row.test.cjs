#!/usr/bin/env node
// GUARD-BUDGET: 30 s - one python load of the landed copy, one throwaway git repo with two commits; no browser, no landing.
// Round 13870 (w4), tooling: the lane-note refusal names the fact it rests on and the base it measured, and a row that is
// already right is accepted.
//
// w10's 13845 was refused twice. Its tree carried 105 sections, its row said 104, and docs/lane-notes.md was not among the round's
// declared files: the refusal was right, and the sentence was not - "the round that appended the section did not raise the row" sent
// the lane to edit a row it had already edited. This drives the check itself, in a throwaway repository, in every shape that cost a
// window, and reads the sentence the lane would actually receive.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'round-lanenote-'));
const notes = path.join(repo, 'docs', 'lane-notes');
fs.mkdirSync(notes, { recursive: true });
const note = (n) => Array.from({ length: n }, (_, i) => '## section ' + (i + 1) + '\n\ntext\n').join('\n');
const index = (n) => '# lane notes\n\n| file | sections |\n| --- | --- |\n| [playlists.md](lane-notes/playlists.md) | ' + n + ' |\n';
const write = (n, stated) => {
  fs.writeFileSync(path.join(notes, 'playlists.md'), note(n));
  fs.writeFileSync(path.join(repo, 'docs', 'lane-notes.md'), index(stated));
};
const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@example.invalid');
git('config', 'user.name', 'g');
write(2, 2);
git('add', '-A');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').stdout.trim();
const at = base.slice(0, 8);

function probe(files) {
  const f = path.join(os.tmpdir(), 'round' + process.pid + '-' + Math.random().toString(36).slice(2) + '.py');
  fs.writeFileSync(f, `
import sys, json
sys.path.insert(0, 'scripts')
import land
problems = land.lane_note_row_problems(${JSON.stringify(repo)}, ${JSON.stringify(base)}, ${JSON.stringify(files)})
print(json.dumps({'problems': [list(p) for p in problems],
                  'sentence': land.lane_note_row_sentence(problems[0], ${JSON.stringify(base)}, ${JSON.stringify(files)}) if problems else ''}))
`);
  const r = spawnSync('python3', [f], { cwd: root, encoding: 'utf8' });
  fs.unlinkSync(f);
  assert.equal(r.status, 0, 'the landed land.py ran: ' + String((r.stderr || '') + (r.stdout || '')).slice(-600));
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

// 1. THE 13845 SHAPE, and the sentence it must produce: the file grew, the row is behind it, and the round does not declare the
//    index. Refused - the row cannot travel - and the sentence says exactly that, with the base and both counts.
write(3, 2);
const w10 = probe(['docs/lane-notes/playlists.md']);
assert.equal(w10.problems.length, 1, 'the 13845 shape is still refused: ' + JSON.stringify(w10.problems));
assert.match(w10.sentence, /docs\/lane-notes\.md is not among this round's declared files/,
  'the sentence names the missing declaration, which is the fact the refusal rests on: ' + w10.sentence);
assert.match(w10.sentence, new RegExp('carried 2 section\\(s\\) at ' + at),
  'the sentence names the base and what the file carried there: ' + w10.sentence);
assert.match(w10.sentence, /carries 3 now/, 'and what it carries now: ' + w10.sentence);
assert.match(w10.sentence, /the row states 2/, 'and what the row states: ' + w10.sentence);
assert.match(w10.sentence, /Add docs\/lane-notes\.md to the round's file list and put 3 in that row/,
  'and the two things to do: ' + w10.sentence);
assert.doesNotMatch(w10.sentence, /did not raise the row/,
  'and does not send the lane back to a row it cannot fix by itself: ' + w10.sentence);

// 2. The same row, now stating what the file carries, with the index still not declared: accepted. This is the second refusal
//    w10 hit - a row already at 105 refused for not travelling - and carrying the index is owed only when the row must change.
write(3, 3);
const correct = probe(['docs/lane-notes/playlists.md']);
assert.equal(correct.problems.length, 0,
  'a row that already states the count this round appended is accepted without the index: ' + JSON.stringify(correct.problems));

// 3. A row behind the file, with the index declared: refused, and the sentence is the delta one - base, three numbers, the way
//    it is wrong, and the number to write.
write(3, 2);
const behind = probe(['docs/lane-notes/playlists.md', 'docs/lane-notes.md']);
assert.equal(behind.problems.length, 1, 'a row behind the file is refused: ' + JSON.stringify(behind.problems));
assert.match(behind.sentence, new RegExp('carried 2 section\\(s\\) at ' + at), 'the delta sentence names the base: ' + behind.sentence);
assert.match(behind.sentence, /carries 3 now/, 'and the count now: ' + behind.sentence);
assert.match(behind.sentence, /states 2/, 'and what the row states: ' + behind.sentence);
assert.match(behind.sentence, /behind the file/, 'and which way it is wrong: ' + behind.sentence);
assert.match(behind.sentence, /Put 3 in that row/, 'and the number to write: ' + behind.sentence);

// 4. The accepted case that already worked: the row is right and the round carries the index.
write(3, 3);
const carries = probe(['docs/lane-notes/playlists.md', 'docs/lane-notes.md']);
assert.equal(carries.problems.length, 0, 'a correct row carried with the round is still accepted: ' + JSON.stringify(carries.problems));

// 5. A round that appends nothing is nobody's business, even with a row that disagrees.
write(2, 9);
const none = probe(['docs/lane-notes/playlists.md']);
assert.equal(none.problems.length, 0, 'a file this round did not grow is not this round\'s to fix: ' + JSON.stringify(none.problems));

spawnSync('rm', ['-rf', repo]);
console.log('PASS the lane-note refusal names the missing declaration and the base, and accepts a row that is already right');
