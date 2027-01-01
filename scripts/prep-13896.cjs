// Round 13896 (playlists lane): the add-to-playlist popover names a full playlist instead of lumping it with a duplicate. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/plmulti';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13896.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13896-the-playlist-add-names-a-full-playlist.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const OLD_MSG = 'function plMultiMsg(name, ok, sk) {\n    // Round 258 fix: one video read "1 videos added".\n    return T("Added to ") + "\\"" + name + "\\": " + ok + " " + T(ok === 1 ? "video added" : "videos added") + (sk ? ", " + sk + " " + T("skipped (already there or full)") : "");\n  }';
const NEW_MSG = 'function plMultiMsg(name, ok, sk, full) {\n    // Round 258 fix: one video read "1 videos added".\n    // Round 13896: the cap is not a duplicate. The rows the playlist could not take are named in the app\'s own full and\n    // left-out sentences, so a person reading the toast can tell "it is already there" from "the playlist is full".\n    var msg = T("Added to ") + "\\"" + name + "\\": " + ok + " " + T(ok === 1 ? "video added" : "videos added");\n    if (sk) msg += ", " + sk + " " + T("skipped (already there or full)");\n    if (full) msg += " \\u00b7 " + T("A playlist holds up to " + PL_VID_CAP + " videos - the other ") + full + " " + T(full === 1 ? "was left out." : "were left out.");\n    return msg;\n  }';
const OLD_ADD = 'var okN = 0, skN = 0;';
const NEW_ADD = 'var okN = 0, skN = 0, fullN13896 = 0;';
const OLD_BRANCH = 'if (findIn(pl.items, m.id) >= 0 || pl.items.length >= PL_VID_CAP) { skN++; return; }';
const NEW_BRANCH = 'if (findIn(pl.items, m.id) >= 0) { skN++; return; } if (pl.items.length >= PL_VID_CAP) { fullN13896++; return; }';
const OLD_CALL = 'toast(plMultiMsg(pl.name, okN, skN));';
const NEW_CALL = 'toast(plMultiMsg(pl.name, okN, skN, fullN13896));';

if (s.indexOf('fullN13896') >= 0) {
  console.log('prep: the add-to-playlist toast already names a full playlist');
} else {
  for (const [old, label] of [[OLD_MSG, 'the multi message'], [OLD_ADD, 'the counter line'], [OLD_BRANCH, 'the skip branch'], [OLD_CALL, 'the toast call']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  s = s.replace(OLD_MSG, NEW_MSG).replace(OLD_ADD, NEW_ADD).replace(OLD_BRANCH, NEW_BRANCH).replace(OLD_CALL, NEW_CALL);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the add-to-playlist toast names a full playlist');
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

const NOTE_TITLE = '## Round 13896 - the add-to-playlist toast names a full playlist';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The add-to-playlist popover\'s multi branch counted two different refusals in one number - rows the playlist already had,\n' +
'and rows it could not take because it was at its cap - and printed "skipped (already there or full)". With a playlist at 50\n' +
'and a three-video batch it answered `Added to "Mine": 0 videos added, 3 skipped (already there or full)`, so the person\n' +
'reading it could not tell a duplicate from the cap.\n\n' +
'Measured before: that toast, with the playlist still at 50. After: `Added to "Mine": 0 videos added \u00b7 A playlist holds up to\n' +
'50 videos - the other 3 were left out.` The duplicate count keeps its own clause, so a mixed batch says both.\n\n' +
'The cap sentence is the import path\'s own, composed from the same two keys, so no new translated row and a moved cap moves\n' +
'the words with it. This is the same shape 13865 fixed on the queue\'s next chip: one sentence that named two causes.\n\n' +
'Guard: `tests/round13896-the-playlist-add-names-a-full-playlist.browser.cjs`.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13896.cjs',
  'tests/round13896-the-playlist-add-names-a-full-playlist.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13896.cjs',
  'tests/round13896-the-playlist-add-names-a-full-playlist.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13896.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13896.py');
