// Round 13799 (playlists lane): the twelve truncating playlist cuts read PL_VID_CAP, and the queue's cuts stay the queue's.
// Idempotent: land.py runs this prep again inside the lock, so every step is a function of the tree it is given.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/slices';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13799.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs'));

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

// The twelve cuts that cut a PLAYLIST down to its cap. Each prefix is unique in the file, so a wrong site fails loudly.
const CUTS = [
  'item.multi.slice(0, 50)',
  'var items233 = pool.slice(0, 50)',
  'badPl9419++; return false; }).slice(0, 50)',
  'var items = uniq489.slice(0, 50)',
  'var items = list.slice(0, 50)',
  'var items = uniqPl7340.slice(0, 50)',
  'var items = pool.slice(0, 50)',
  'items: fo.items.slice(0, 50)',
  'var alItems = alPl.items.slice(0, 50)',
  'var items311 = alPl311.items.slice(0, 50)',
  'var items = plShuffled(pool).slice(0, 50)',
  'var kept8230 = ids8230.slice(0, 50)'
];
let done = 0;
CUTS.forEach(function (lit) {
  if (s.indexOf(lit) < 0) {
    // Already converted is fine (a re-run); missing altogether is not, and silently skipping it is how one of the twelve
    // stayed on the literal while the prep reported success.
    if (s.indexOf(lit.replace('slice(0, 50)', 'slice(0, PL_VID_CAP)')) >= 0) return;
    throw new Error('a playlist cut was not found in this tree: ' + lit.slice(0, 80));
  }
  const hits = s.split(lit).length - 1;
  if (hits !== 1) throw new Error('expected 1 of ' + JSON.stringify(lit.slice(0, 60)) + ', found ' + hits);
  s = s.split(lit).join(lit.replace('slice(0, 50)', 'slice(0, PL_VID_CAP)'));
  done++;
});
if (done) {
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: ' + done + ' playlist cut(s) now read PL_VID_CAP');
} else {
  console.log('prep: every playlist cut already reads the playlist cap in this tree');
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
const NOTE_TITLE = '## Round 13799 - the playlist cuts read the playlist cap, and the queue\'s cuts stay the queue\'s';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'13784 made a playlist\'s video cap one number for the comparisons and the sentences. The other half of the same defect was\n' +
'the paths that cut a list DOWN to the cap: twelve of them still typed 50, in the save-as-playlist chips, the import, the\n' +
'merge, the shuffle, the dedupe check and the load. A cap moved in the comparisons and left in the cuts would refuse at the\n' +
'new number and then store the old one.\n\n' +
'The change is those twelve cuts reading `PL_VID_CAP`. They were sorted before any was converted, because the 26 `slice(0,\n' +
'50)` sites in the bundle are not one defect: nine cut the QUEUE (the load, the merge, the shuffle, the restore points) and\n' +
'one cuts Watch later, and converting those with the playlist constant would change a queue cut silently. Those are named in\n' +
'the guard as still reading 50, so a constant put on the wrong list fails on the list it was put on, and they are left for a\n' +
'round that takes the queue\'s number.\n\n' +
'Three sites could not be named from the code around them and are untouched, listed here rather than guessed: the share-link\n' +
'payload cap (`items.slice(0, 50)` in `linkOf`), the calendar export\'s `p.list.slice(0, 50)`, and the cue rows\n' +
'(`}).slice(0, 50)` before the name is trimmed to 80). Each is a cap, none is visibly a playlist\'s, and a wrong constant\n' +
'here would lose a person\'s rows in an export nobody reads until they need it.\n\n' +
'Guard: `tests/round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs` - it names all twelve converted cuts, four queue\n' +
'cuts that must still read 50, and the three unclassified ones that must not move.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13799.cjs',
  'tests/round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13799.cjs',
  'tests/round13799-the-playlist-cuts-read-the-playlist-cap.test.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13799.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13799.py');
