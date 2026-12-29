// Round 13916 (playlists lane): an empty playlist's queue chips say the playlist is empty. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/empty';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13916.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13916-an-empty-playlists-queue-chips-say-it-is-empty.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const EMPTY = 'if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }';
const OLD_A = 'var qUnwBtn326 = btn(T("\\u2795 Queue playlist unwatched"), "", function () {';
const NEW_A = OLD_A + ' ' + EMPTY;
const OLD_B = 'var snapQT = lib.queue.slice(), spQT = qPos, addQT = [], fullQT7413 = 0;';
const NEW_B = OLD_B + ' ' + EMPTY;
const OLD_C = 'function plQueueNext202(pl) {\n    var snap = lib.queue.slice()';
const NEW_C = 'function plQueueNext202(pl) { ' + EMPTY + '\n    var snap = lib.queue.slice()';

if (s.indexOf('function plQueueNext202(pl) { ' + EMPTY) >= 0) {
  console.log('prep: the queue chips already say the playlist is empty');
} else {
  for (const [old, label] of [[OLD_A, 'the unwatched chip'], [OLD_B, 'the top rated chip'], [OLD_C, 'the next chip']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  s = s.replace(OLD_A, NEW_A).replace(OLD_B, NEW_B).replace(OLD_C, NEW_C);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the queue chips say the playlist is empty');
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

const NOTE_TITLE = '## Round 13916 - an empty playlist\'s queue chips say it is empty';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'An empty playlist\'s three queue chips answered from their own pools instead of from the playlist. With nothing in it they\n' +
'said: "Everything in this playlist is watched or already queued." (the unwatched chip - a claim about videos that do not\n' +
'exist), "No videos in this playlist rated 4 or 5 stars to add." (the top rated chip - true but about a different question),\n' +
'and "Already before or at the current video, or queue full: 0" (the next chip - two causes, neither of them possible, and a\n' +
'zero). The card already has the right sentence for this state, `No videos in this playlist yet.`, which its play path uses.\n\n' +
'Measured before: those three lines, with an empty playlist and an empty queue. After: all three say "No videos in this\n' +
'playlist yet.", and nothing reaches the queue.\n\n' +
'The guard drives the three real chips on an empty playlist and refuses any answer that claims something cannot be true -\n' +
'watched-or-queued, or a two-cause sentence - so a future chip that forgets the empty state is caught the same way.\n\n' +
'Guard: `tests/round13916-an-empty-playlists-queue-chips-say-it-is-empty.browser.cjs`.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13916.cjs',
  'tests/round13916-an-empty-playlists-queue-chips-say-it-is-empty.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13916.cjs',
  'tests/round13916-an-empty-playlists-queue-chips-say-it-is-empty.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13916.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13916.py');
