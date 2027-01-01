// Round 14205 (queue lane): a guard-only round. The queue-key measurements this lane took on 2026-12-25 are pinned as a
// regression witness - nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/qkeys';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14205.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14205 - the queue keys wait for a link, and the slash does not steal';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, with a three-row queue loaded in `vp-library.v1` and real key events. The sheet\n' +
'qualifies the queue keys "with a link open", so the question was whether they stay quiet when a local FILE is open, and\n' +
'what they do with nothing open at all. Both answers were already true; this round only pins them.\n\n' +
'- With a local file playing: `n`, `p`, `e`, `z` and `w` left the queue exactly as it was (Queue A, B, C), added nothing to\n' +
'  Favourites and nothing to Watch later. `z` did not remove the playing row and `e` did not append one, which is the\n' +
'  expensive way this could have been wrong.\n' +
'- With a local file playing: `q` turned picture-in-picture on, as its row says, and the queue stayed untouched.\n' +
'- With nothing open at all: the same five keys still changed nothing, and `q` answered "Not playing from the queue - here\n' +
'  it is." The sheet does not cover that case, and the sentence is true.\n' +
'- `/` put focus in the library search box in both states, and a slash pressed while the box already had "abc" in it became\n' +
'  the text "abc/" - the box is not stolen from, so a slash in a search word stays a slash.\n\n' +
'One case this round could NOT measure: `v` (search your videos with your voice). Its press showed the previous toast\n' +
'still on screen, so its own answer was never confirmed; it stays unmeasured rather than called a gap. Measuring it needs\n' +
'the speech API stubbed.\n\n' +
'Guard: `tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs`. Proved able to fail\n' +
'twice: taking the focus call out of the `/` handler went red on "/ puts focus in the library search box with nothing\n' +
'open" (`\'\'` against `libSearch`), and killing the file player\'s `q` branch went red on "q with a file open turns\n' +
'picture-in-picture on" (`false` against `true`). Both restored before the landing.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the measurement to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], m[0].replace('| ' + m[1] + ' |', '| ' + sections + ' |')); fs.writeFileSync(idx, t); console.log('prep: the queue row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14205.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14205.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14205.py');
