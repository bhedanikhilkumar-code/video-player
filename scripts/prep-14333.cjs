// Round 14333 (queue lane): a guard-only round. The sheet's copy and find measurements this lane took on 2026-12-25 are
// pinned - nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/sheetcopy';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14333-the-list-copies-whole-and-a-word-still-finds-its-rows.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14333.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14333 - the list copies whole, and a word still finds its rows';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, both helpers the shortcut sheet carries, with the clipboard read back.\n\n' +
'- "Copy the list" copied all 71 rows the sheet shows, its note said "Copied 71 shortcuts.", and every row\'s text was in\n' +
'  the clipboard whole. The header line "Keyboard shortcuts" comes first, so the copied text is 72 lines for 71 rows.\n' +
'- The find box: a word still searches the sentence ("volume" returns the rows that mention it, and every row it returns\n' +
'  mentions the word), "home" still finds the Home / End row, and the count line agrees with the rows on screen\n' +
'  ("Showing N of 71 shortcuts.").\n\n' +
'This is the pair that a one-letter query sits on top of - round 14304 fixed that a single character asks about a key -\n' +
'and both halves are pinned here so neither the copy nor the word search can drift while that rule is refined.\n\n' +
'Guard: `tests/round14333-the-list-copies-whole-and-a-word-still-finds-its-rows.browser.cjs`. Proved able to fail: making\n' +
'the copy note undercount by one turned it red on "the note counts every row the sheet shows" (70 against 71), then\n' +
'restored.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the measurement to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], m[0].replace('| ' + m[1] + ' |', '| ' + sections + ' |')); fs.writeFileSync(idx, t); console.log('prep: the queue row now says ' + sections); }
}

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14333.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14333.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14333.py');
