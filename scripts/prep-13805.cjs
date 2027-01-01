// Round 13805 (playlists lane): the nine truncating queue cuts read QUEUE_CAP, Watch later's reads LATER_CAP, and the
// playlist's twelve stay the playlist's. Round 13799 converted the playlist's and named these; this takes them.
// Idempotent: land.py runs this prep again inside the lock, so every step is a function of the tree it is given.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/qcuts';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13805.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13805-the-queue-cuts-read-the-queue-cap.test.cjs'));

// The bundle the BASE carries: the module has to declare the removal of that one, and on a re-run the tree carries this
// round's bundle already.
const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

// The nine cuts that cut the QUEUE down to its cap, and the one that cuts Watch later. Each pair is (literal, replacement).
const CUTS = [
  ['overQ9429 = Math.max(0, qKept9429.length - 50); lib.queue = qKept9429.slice(0, 50);',
   'overQ9429 = Math.max(0, qKept9429.length - QUEUE_CAP); lib.queue = qKept9429.slice(0, QUEUE_CAP);'],
  ['queue: libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue).slice(0, 50),',
   'queue: libMergeList7472(stored7472.queue, libBase7472.queue, lib.queue).slice(0, QUEUE_CAP),'],
  ['st11212.queue = back11212.list.slice(0, 50);', 'st11212.queue = back11212.list.slice(0, QUEUE_CAP);'],
  ['lib.queue = src.slice(0, 50)', 'lib.queue = src.slice(0, QUEUE_CAP)'],
  ['lib.queue = shuffled10144.slice(0, 50)', 'lib.queue = shuffled10144.slice(0, QUEUE_CAP)'],
  ['st11240.queue = list.slice(0, 50)', 'st11240.queue = list.slice(0, QUEUE_CAP)'],
  ['lib.queue = pl.items.slice(0, 50)', 'lib.queue = pl.items.slice(0, QUEUE_CAP)'],
  ['queue: libMergeList7472(o.queue, base7472.queue, lib.queue).slice(0, 50),',
   'queue: libMergeList7472(o.queue, base7472.queue, lib.queue).slice(0, QUEUE_CAP),'],
  ['o.queue.filter(validItem).slice(0, 50)', 'o.queue.filter(validItem).slice(0, QUEUE_CAP)'],
  ['later: libMergeList7472(o.later, base7472.later, lib.later).slice(0, 50),',
   'later: libMergeList7472(o.later, base7472.later, lib.later).slice(0, LATER_CAP),']
];
let done = 0;
CUTS.forEach(function (pair) {
  const lit = pair[0], to = pair[1];
  if (s.indexOf(lit) < 0) {
    // Already converted is fine (a re-run). Missing altogether is not: a prep that skips a site it was told to convert
    // reports success over a site that stayed on the literal, which is how 13799's first pass converted eleven of twelve.
    if (s.indexOf(to) >= 0) return;
    throw new Error('a cut this round was told to convert is not in this tree: ' + lit.slice(0, 80));
  }
  const hits = s.split(lit).length - 1;
  if (hits !== 1) throw new Error('expected 1 of ' + JSON.stringify(lit.slice(0, 60)) + ', found ' + hits);
  s = s.split(lit).join(to);
  done++;
});
if (done) {
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: ' + done + ' queue/later cut(s) now read their own cap');
} else {
  console.log('prep: every queue cut already reads the queue cap in this tree');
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

// The lane note, its index row and the total, all recomputed from the files.
const NOTE_TITLE = '## Round 13805 - the queue cuts read the queue cap, and the playlist\'s stay the playlist\'s';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'queue.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'13799 converted the twelve paths that cut a PLAYLIST down to its cap and named ten others as belonging to a different\n' +
'list. This round takes them: nine cuts of the QUEUE - its load, its two merge paths, its shuffle, its two restore points,\n' +
'its rebuild from a playlist and its duplicate-check - and the one cut of Watch later. Each now reads the number of the\n' +
'list it cuts, so a queue cut can no longer move with the playlist cap or stay on a literal while the playlist moves.\n\n' +
'The playlist\'s twelve are named in the guard as still reading PL_VID_CAP, so a constant put on the wrong list fails on the\n' +
'list it was put on. That is the whole reason this was two rounds and not one: the same number, 50, meant four different\n' +
'caps, and a single sweep would have changed a queue cut under a playlist constant with nothing to catch it.\n\n' +
'The three sites no code around them names are still untouched and still unclassified, listed here so the next lane does\n' +
'not re-derive them: the share-link payload cap (`items.slice(0, 50)` in `linkOf`), the calendar export\'s\n' +
'`p.list.slice(0, 50)`, and the cue rows (`}).slice(0, 50)` before the name is trimmed to 80). None of the three is\n' +
'visibly a queue cut; if one turns out to be, it belongs in a round that can say whose cap it is.\n\n' +
'The rule this round carries from 13799\'s own first pass: a prep throws when a site it was told to convert is not in the\n' +
'tree, and only tolerates "already converted". A prep that skips a literal it cannot find reports success over a site that\n' +
'stayed on the literal - which is how eleven of twelve were converted and called done.\n\n' +
'Guard: `tests/round13805-the-queue-cuts-read-the-queue-cap.test.cjs` - nine queue cuts, one Watch later cut, the\n' +
'playlist\'s twelve, and the three unclassified ones.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/queue.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) {
    t = t.replace(m[0], '| [queue.md](lane-notes/queue.md) | ' + sections + ' |');
    fs.writeFileSync(idx, t);
    console.log('prep: the queue row now says ' + sections);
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

// One step above the base, idempotent.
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
  'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-13805.cjs',
  'tests/round13805-the-queue-cuts-read-the-queue-cap.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/queue.md', 'scripts/prep-13805.cjs',
  'tests/round13805-the-queue-cuts-read-the-queue-cap.test.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13805.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13805.py');
