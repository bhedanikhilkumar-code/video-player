// Round 13834 (playlists lane): the add-to-queue chip on a list card names all three outcomes of a partial add. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/addall';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13834.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13834-the-add-to-queue-chip-names-all-three-outcomes.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const OLD_ADD = 'function listAdd(items) {\n    var n = 0;\n    items.filter(validItem).forEach(function (x) { if (findIn(lib.queue, x.id) < 0 && lib.queue.length < QUEUE_CAP) { lib.queue.push(qRow7382(x)); n++; } });\n    saveLib(); renderLib();\n    libSay(n ? T("Added to the queue:") + " " + n : T("Already in the queue, or the queue is full at " + QUEUE_CAP + "."));\n  }';
const NEW_ADD = 'function listAdd(items) {\n    var n = 0, dup13834 = 0, full13834 = 0;\n    items.filter(validItem).forEach(function (x) { if (findIn(lib.queue, x.id) >= 0) { dup13834++; return; } if (lib.queue.length >= QUEUE_CAP) { full13834++; return; } lib.queue.push(qRow7382(x)); n++; });\n    saveLib(); renderLib();\n    libSay(n ? T("Added to the queue:") + " " + n + (dup13834 ? " - " + (dup13834 === 1 ? T("1 was already in the queue, skipped") : dup13834 + " " + T("were already in the queue, skipped")) : "") + (full13834 ? " - " + queueLeftOut9414(full13834) : "") : T("Already in the queue, or the queue is full at " + QUEUE_CAP + "."));\n  }';

if (s.indexOf('dup13834') >= 0) {
  console.log('prep: the add chip already names all three outcomes');
} else {
  if (s.indexOf(OLD_ADD) < 0) throw new Error('listAdd was not found');
  s = s.replace(OLD_ADD, NEW_ADD);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the add chip names all three outcomes');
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

const NOTE_TITLE = '## Round 13834 - the add-to-queue chip names all three outcomes of a partial add';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The "Add to queue" chip on the Favourites, Watch later and Recently watched cards adds what fits and stops at the queue\'s\n' +
'cap. One press can end three ways at once - rows added, rows already queued, rows the cap kept out - and the chip answered\n' +
'with one sentence for all of them: "Added to the queue: 4". A person reading that had to work out for themselves that two of\n' +
'their favourites were already queued and two never went in.\n\n' +
'Measured before, on a queue of 46 and six favourites of which two were already queued: the queue reaches 50 and the card\n' +
'says "Added to the queue: 4" and nothing else. After: "Added to the queue: 4 - 2 were already in the queue, skipped - 2 left\n' +
'out - the queue holds 50 videos."\n\n' +
'The two clauses are the app\'s own rows - "1 was already in the queue, skipped" and "were already in the queue, skipped"\n' +
'are what the link-add path already prints - and `queueLeftOut9414` is the cap sentence every other chip uses, so there is no\n' +
'new translated row and a moved cap moves the sentence with it.\n\n' +
'Guard: `tests/round13834-the-add-to-queue-chip-names-all-three-outcomes.browser.cjs` - it seeds the queue and the\n' +
'favourites, presses the real chip, and reads the card\'s line and the queue length.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13834.cjs',
  'tests/round13834-the-add-to-queue-chip-names-all-three-outcomes.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13834.cjs',
  'tests/round13834-the-add-to-queue-chip-names-all-three-outcomes.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13834.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13834.py');
