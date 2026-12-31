// Round 13865 (playlists lane): the playlist card's "Queue playlist next" chip names a full queue instead of two causes. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/plfull';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13865.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13865-the-playlist-queue-chips-name-a-full-queue.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const OLD_A = 'var room = Math.max(0, 50 - snap.length), add = [], picked = {}, skipped = 0;';
const NEW_A = 'var room = Math.max(0, 50 - snap.length), add = [], picked = {}, skipped = 0, full13865 = 0;';
const OLD_B = 'if (!existing && room <= 0) { skipped++; return; }';
const NEW_B = 'if (!existing && room <= 0) { full13865++; return; }';
const OLD_C = 'if (!add.length) { plSay(T("Already before or at the current video, or queue full:") + " " + skipped); return; }';
const NEW_C = 'if (!add.length) { plSay(full13865 ? T("The queue is full at " + QUEUE_CAP + " videos.") + " " + queueLeftOut9414(full13865) : T("Already before or at the current video, or queue full:") + " " + skipped); return; }';
const OLD_D = 'if (skipped) message += " \u00b7 " + T("Already before or at the current video, or queue full:") + " " + skipped;';
const NEW_D = OLD_D + ' if (full13865) message += " \u00b7 " + queueLeftOut9414(full13865);';

if (s.indexOf('full13865') >= 0) {
  console.log('prep: the next chip already names a full queue');
} else {
  for (const [old, label] of [[OLD_A, 'the room count'], [OLD_B, 'the skip branch'], [OLD_C, 'the nothing-added line'], [OLD_D, 'the partial line']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  s = s.replace(OLD_A, NEW_A).replace(OLD_B, NEW_B).replace(OLD_C, NEW_C).replace(OLD_D, NEW_D);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the next chip names a full queue');
}

const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
if (want === treeBundle) {
  console.log('prep: the bundle name did not move, so this is a re-apply');
} else {
  fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
  fs.unlinkSync(file);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  if (html.indexOf('"' + treeBundle + '"') < 0) throw new Error('index.html does not point at ' + treeBundle);
  fs.writeFileSync(path.join(root, 'index.html'), html.replace('"' + treeBundle + '"', '"' + want + '"'));
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (parts[0] === treeBundle) return want + ' ' + want.split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
  if (named() !== want) throw new Error('index.html names ' + named() + ' but the rename produced ' + want);
  console.log('prep: renamed ' + treeBundle + ' -> ' + want);
}

const NOTE_TITLE = '## Round 13865 - the queue-next chip names a full queue';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'A playlist\'s "Queue playlist next" chip lines the playlist up after the playing row. It counts two different refusals in one\n' +
'number: rows already before or at the current video, and rows that did not fit because the queue was full. With a full\n' +
'queue and a six-video playlist it answered "Already before or at the current video, or queue full: 6" - two causes, and a\n' +
'number that does not say which.\n\n' +
'Measured before, on a queue of 50 and a six-video playlist: the card says that sentence and the queue stays at 50. After: it\n' +
'says "The queue is full at 50 videos. 6 left out - the queue holds 50 videos.", and a partial add names the full case\n' +
'separately from the before case.\n\n' +
'The two sentences are the app\'s own - the queue-full line is what the add chips already print, and `queueLeftOut9414` is the\n' +
'cap sentence every other queue path uses - so no new translated row and a moved cap moves the words with it. The other two\n' +
'chips on the card already answered a full queue plainly; only this one did not.\n\n' +
'Guard: `tests/round13865-the-playlist-queue-chips-name-a-full-queue.browser.cjs`.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/playlists.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the playlists row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [playlists.md](lane-notes/playlists.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the playlists row now says ' + sections);
  }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) {
    t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections');
    fs.writeFileSync(idx, t2);
    console.log('prep: the index total now says ' + sum);
  }
}

{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already) {
    const bumped = step(basePkg.version);
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
}

const newBundle = named();
const files = ['index.html', newBundle, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13865.cjs',
  'tests/round13865-the-playlist-queue-chips-name-a-full-queue.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13865.cjs',
  'tests/round13865-the-playlist-queue-chips-name-a-full-queue.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13865.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13865.py');
