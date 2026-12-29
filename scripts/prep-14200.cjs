// Round 14200 (queue lane): a guard-only round. The shortcut-seam measurements this lane took on 2026-12-25 are pinned as a
// regression witness - nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/keyspeed';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14200-the-speed-volume-and-escape-keys-keep-their-promises.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14200.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14200 - the speed, volume and Escape keys, measured against the sheet';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, in the file player with a 30 s local file and with real key events, against what\n' +
'the shortcut sheet promises. Every line below was already true, so this round changes nothing in the page.\n\n' +
'- Speed, `<` and `>`: the sheet says "slower / faster playback speed" and states no range. The player\'s chips are 0.5x,\n' +
'  0.75x, 1x, 1.25x, 1.5x, 2x, 2.5x, 3x, and the keys walk exactly that row: from 1x, `>` gave 1.25, 1.5, 2, 2.5, 3 and\n' +
'  stopped at 3; `<` walked back to 0.5 and stopped. Both ends are silent, and the lit chip always names the rate the key\n' +
'  reached. `\\` puts the speed back to 1x. The file player never reaches 0.25x - no chip offers it, so the keys do not\n' +
'  either. The YouTube path is a different ladder (0.25x to 2x, and it says "Already at the fastest speed (2x)" at the\n' +
'  top); the sheet promises no range, so neither is a false claim, but the same key does not do the same thing in both\n' +
'  players.\n' +
'- Volume: the sheet promises `+ / - (or = / _)` and `Up / Down`. All six keys moved the volume by 5 and it stopped at 0\n' +
'  and at 100.\n' +
'- Escape: all four clauses of the sheet\'s Esc row hold. Ctrl+K opens the command palette (`#vpPal`, focus in\n' +
'  `#vpPalIn`) and Escape closes it; Escape leaves cinema mode; Escape unlocks the touch lock; Escape clears the library\n' +
'  search while the box has focus.\n' +
'- `?` opens the full-size shortcut sheet with no video open and a second `?` closes it, as its row says. With the\n' +
'  shortcuts section (`#scBox`, a details element) open and the palette on top of it, Escape closes the palette and\n' +
'  leaves the section open, and a second Escape does nothing - the topmost thing is the only thing, and nothing on screen\n' +
'  claims otherwise.\n\n' +
'One measurement lesson, paid for twice today: a synthetic `KeyboardEvent` dispatched on `document` is not the app\'s\n' +
'path. The first palette test dispatched one and read the palette as unclosable; real key events close it. Every case in\n' +
'the guard presses real keys.\n\n' +
'Guard: `tests/round14200-the-speed-volume-and-escape-keys-keep-their-promises.browser.cjs`. Each half was proved able to\n' +
'fail: dropping 3x from the player\'s ladder turned the speed walk red on exactly its own assertion\n' +
'(`[1.25, 1.5, 2, 2.5, 2.5]` against `[1.25, 1.5, 2, 2.5, 3]`), and killing the cinema Escape handler turned the\n' +
'"Escape leaves cinema mode" assertion red. Both were restored before the landing.\n';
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

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14200.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14200.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14200.py');
