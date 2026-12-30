// Round 13808 (playlists lane): a playlist loaded past its cap says what did not load. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/surprise';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13808.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13808-a-playlist-loaded-past-its-cap-says-what-did-not-load.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const OLD_DECL = 'var badPl9419 = 0;';
const NEW_DECL = 'var badPl9419 = 0, overPl13808 = [];';
const OLD_PUSH = 'if (p && typeof p.name === "string" && Array.isArray(p.items)) playlists.push({ name: p.name,';
const NEW_PUSH = 'if (p && typeof p.name === "string" && Array.isArray(p.items)) { var plKept13808 = p.items.filter(function (x) { return validItem(x); }).length; if (plKept13808 > PL_VID_CAP) overPl13808.push({ name: p.name, n: plKept13808 - PL_VID_CAP }); }\n      ' + OLD_PUSH;
const OLD_EXPOSE = 'try { if (badPl9419) window.__vpBadRowsLoad9418 = (window.__vpBadRowsLoad9418 || 0) + badPl9419; } catch (eBadPl9419) {}';
const NEW_EXPOSE = 'try { if (badPl9419) window.__vpBadRowsLoad9418 = (window.__vpBadRowsLoad9418 || 0) + badPl9419; } catch (eBadPl9419) {}\n  try { window.__vpOverPl13808 = overPl13808; } catch (eOverPl13808) {}';
const OLD_BOOT = '    if (over9429.later > 0) said9429 += (said9429 ? " " : "") + over9429.later + " " + T("left out - Watch later is full at " + LATER_CAP + ".");';
const NEW_BOOT = OLD_BOOT + '\n    (window.__vpOverPl13808 || []).forEach(function (oPl13808) { said9429 += (said9429 ? " " : "") + "\\"" + oPl13808.name + "\\": " + T("A playlist holds up to " + PL_VID_CAP + " videos - the other ") + oPl13808.n + " " + T(oPl13808.n === 1 ? "was left out." : "were left out."); });';

if (s.indexOf('overPl13808') >= 0) {
  console.log('prep: the playlist load already says what its cap left out');
} else {
  for (const [old, label] of [[OLD_DECL, 'the playlist load counter'], [OLD_PUSH, 'the playlist load push'], [OLD_EXPOSE, 'the playlist load publish'], [OLD_BOOT, 'the boot line']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  s = s.replace(OLD_DECL, NEW_DECL).replace(OLD_PUSH, NEW_PUSH).replace(OLD_EXPOSE, NEW_EXPOSE).replace(OLD_BOOT, NEW_BOOT);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: the playlist load names the videos its cap left out');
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

const NOTE_TITLE = '## Round 13808 - a playlist loaded past its cap says what did not load';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'A playlist is trimmed to PL_VID_CAP when the device\'s copy is read: the load keeps the rows the validator accepts and\n' +
'`slice(0, PL_VID_CAP)` the rest, with no counter. The library next door counts its own two cuts into\n' +
'`window.__vpOverLoad9429` and the boot line names them in the library\'s line ("3 left out - the queue holds 50 videos.").\n' +
'The playlist load said nothing, so a device holding a 53-video playlist opened with the card reading 50 videos and no\n' +
'word about the three, and the next playlist save wrote the 50 back: the rows were gone and nothing had said so.\n\n' +
'Reading, before and after, on a device with a 53-video playlist and a 3-video one: before, the card reads "Long one 50\n' +
'videos" and the library line is empty; after, the line says "\\"Long one\\": A playlist holds up to 50 videos - the other 3\n' +
'were left out." and the playlist that fits is not named. The device still holds all 53 until a playlist save rewrites it.\n\n' +
'The sentence is the import path\'s own, composed from the same two keys, so there is no new translated row and a moved cap\n' +
'moves the sentence with it.\n\n' +
'Guard: `tests/round13808-a-playlist-loaded-past-its-cap-says-what-did-not-load.browser.cjs` - it seeds both playlists,\n' +
'boots, and reads the card and the library line.\n';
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
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13808.cjs',
  'tests/round13808-a-playlist-loaded-past-its-cap-says-what-did-not-load.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const moduleArgs = ['index.html', newBundle, before, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13808.cjs',
  'tests/round13808-a-playlist-loaded-past-its-cap-says-what-did-not-load.browser.cjs'];
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13808.py', head].concat(moduleArgs),
  { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + files.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13808.py');
