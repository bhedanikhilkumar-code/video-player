// Round 14107 (queue lane): a guard-only round. The measurements this lane took on 2026-12-25 are pinned as a regression
// witness - nothing in the page changes. Idempotent.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/importguard';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round14107-the-import-and-the-empty-lines-keep-their-words.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14107.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 14107 - the measurements behind the empty states and the playlist import';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'library.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25, after round 14035, in three states - genuinely empty, filtered to nothing, and storage blocked -\n' +
'and the result was that every one of them was already telling the truth:\n\n' +
'- Genuinely empty: "No favourites yet. Load a video and tap Add to favourites.", "Nothing saved for later yet. Load a\n' +
'  video and tap Watch later.", "Videos you play will show up here.", "Queue is empty. Add links with Add to queue.",\n' +
'  "No saved playlists yet. Fill the queue, type a name above and tap Save.", "Load a video first, then save a moment."\n' +
'- Filtered to nothing: `#libSearchMsg` says "Nothing matches. Try another word.", the lists keep their rows (the search\n' +
'  hides them rather than emptying them), and the playlists card draws no empty line while a playlist exists.\n' +
'- Storage blocked: 14035 covers favourites, watch later, history, queue and the continue label; the moments card already\n' +
'  said "Could not read this video\'s saved items - the browser is blocking this device\'s storage."\n\n' +
'Two findings died on a second look, both from reading the wrong element: the downloader card read as empty because\n' +
'innerText of a collapsed section is empty (its textContent is 1,495 characters, with the placeholder and the\n' +
'"YouTube links can\'t be downloaded" sentence), and the playlists card looked as if it lied because the probe saved with\n' +
'`#plBtn` (the YouTube import) instead of `#plSaveBtn` (save queue as playlist).\n\n' +
'The playlist import itself was measured with the free server stubbed, five cases: a link with no list= never reaches the\n' +
'server and says "Paste a YouTube playlist link first (it has list=... in it)."; an empty playlist says "No videos found in\n' +
'that playlist."; sixty videos fill the queue to 50 in playlist order and say "Added 50 videos ... The queue is now full\n' +
'(50)."; a queue at 48 takes 2 and says the same; an all-duplicate import says "Those videos are already in the queue." and\n' +
'the row survives a reload.\n\n' +
'All of it is pinned in `tests/round14107-the-import-and-the-empty-lines-keep-their-words.browser.cjs`, and each assertion\n' +
'was proved able to fail by mutating the sentence it watches (the empty-playlist line and the cap note were both replaced\n' +
'and the guard went red on exactly those two).\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the measurement to docs/lane-notes/library.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[library\.md\]\(lane-notes\/library\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the library row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], '| [library.md](lane-notes/library.md) | ' + sections + ' |'); fs.writeFileSync(idx, t); console.log('prep: the library row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

const FILES = [GUARD, 'docs/lane-notes.md', 'docs/lane-notes/library.md', 'scripts/prep-14107.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14107.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('patch scripts/patch-14107.py');
