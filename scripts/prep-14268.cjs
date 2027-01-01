// Round 14268 (queue lane): a guard-only round. The m / f / r / v measurements this lane took on 2026-12-25 are pinned as a
// regression witness - nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/mfrv';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14268-the-player-keys-and-voice-search-wait-for-what-they-need.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14268.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14268 - m, f and r act on the file player, and v still waits for a link';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 on merged main, with real key events, in two states. Everything below was already true; this round\n' +
'only pins it.\n\n' +
'- With nothing open at all: m, f, r and v changed nothing (mute, loop and full screen all stayed as they were) and none of\n' +
'  them said anything. That is what the sheet implies - there is nothing to mute or loop yet.\n' +
'- With a local file playing: m unmuted a muted file, f turned full screen on, and r turned loop on. All three act on the\n' +
'  file player, as their rows say.\n' +
'- With a local file playing, v changed nothing: the sheet gives v to "a link open" (search your videos with your voice),\n' +
'  and it stays quiet for a file. That qualifier is the one worth pinning, because the cheap way to break it is to let the\n' +
'  voice search open over a local file.\n\n' +
'The voice search itself (with a link open) is still unmeasured: it needs the speech API and a video, and this sandbox has\n' +
'no network. It stays unmeasured rather than called a gap.\n\n' +
'Guard: `tests/round14268-the-player-keys-and-voice-search-wait-for-what-they-need.browser.cjs`. Proved able to fail twice:\n' +
'killing the file player\'s `f` branch went red on "f with a file open turns full screen on" (`false` against `true`), and\n' +
'killing its `r` branch went red on "r with a file open turns loop on" (`false` against `true`). Both restored before the\n' +
'landing.\n';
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

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-14268.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14268.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14268.py');
