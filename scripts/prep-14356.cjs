// Round 14356 (queue lane): a guard-only round. The queue row's own controls, measured on 2026-12-25, are pinned -
// nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/rowctl';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14356-the-queue-rows-own-controls-say-what-they-do.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14356.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14356 - the queue row\'s own controls say what they do';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, with a three-row queue and real clicks. Every case was already true; this round\n' +
'only pins it.\n\n' +
'- Move up on the first row is disabled (there is nothing above it) and enabled on a later row, where it moves that row\n' +
'  above the one before it.\n' +
'- Remove names its row ("Remove: Queue A"), takes it out, and the toast carries two separate controls: a Dismiss button\n' +
'  and an Undo chip reading "Undo (Alt+Z)". Clicking the Undo chip puts the row back in its old place.\n' +
'- The lock chip names its row while unlocked ("Lock in the queue: Queue A") and flips to "Locked - clean-up chips keep\n' +
'  it: Queue A" once locked, with a toast that says the same.\n\n' +
'A measurement note worth keeping: reading `#vpToast button` picks the Dismiss button first, so an Undo test written that\n' +
'way reads a dismissal as a failed undo. The Undo chip is `button.vp-undo`; the guard asks for it by that name.\n\n' +
'Guard: `tests/round14356-the-queue-rows-own-controls-say-what-they-do.browser.cjs`. Proved able to fail: making the lock\n' +
'chip always say "Lock in the queue" turned it red on "the chip says it is locked now, and still names its row"\n' +
'(`Lock in the queue: Queue A` against `Locked - clean-up chips keep it: Queue A`), then restored.\n';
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

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14356.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14356.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14356.py');
