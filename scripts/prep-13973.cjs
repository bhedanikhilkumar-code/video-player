// Round 13973 (queue lane): a guard waits for the state it is about, not for a number of milliseconds. Test-only.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/gtime';
const root = path.resolve(process.argv[2] || '.');
const GUARD = 'tests/round13968-a-pasted-link-is-opened-before-it-is-queued.browser.cjs';

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13973.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, GUARD));

const NOTE_TITLE = '## Round 13973 - a guard waits for the state it is about, not for a number of milliseconds';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'downloader.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Round 13968\'s guard read the item indexes after a fixed 2500 ms wait. On a loaded box the five downloads that link queues\n' +
'had not all been posted by then, so it failed on a tree that was correct - measured on merged main: one run read\n' +
'[0,1,2,3,4] and the next [0,1,2,3] on the same commit. A guard that fails on a correct tree teaches the fleet to re-run it\n' +
'rather than read it.\n\n' +
'The guard now polls for the state it is about: the six rows, the fifth download for the five-item link, the rows carrying\n' +
'their titles, and the single link being queued once, each with a real timeout that names what it waited for.\n\n' +
'Proved both ways against the same stub, which is slow on purpose (each download task answers 900 ms later, so the paste\n' +
'takes about 4.5 s): the guard as it stood read [0,1] and failed; the guard in this round reads [0,1,2,3,4] and passes.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/downloader.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[downloader\.md\]\(lane-notes\/downloader\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the downloader row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [downloader.md](lane-notes/downloader.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the downloader row now says ' + sections);
  }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

// A test-and-docs round carries no user-visible file, so it takes no version: the landing runs with --tooling.

const FILES = [GUARD, 'rounds/NUMBERS.md', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', 'scripts/prep-13973.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13973.py', head].concat(FILES), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ');
console.log('patch scripts/patch-13973.py');
