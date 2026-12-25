// Round 13936 (queue lane): parking a playlist into Watch later names which reason kept a row out. Idempotent, base bundle from HEAD.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/plwl';
const root = path.resolve(process.argv[2] || '.');
const BUNDLE = /app-1\.[0-9a-f]{10}\.js/;
const named = () => {
  const m = fs.readFileSync(path.join(root, 'index.html'), 'utf8').match(BUNDLE);
  if (!m) throw new Error('index.html names no app-1 bundle');
  return m[0];
};

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13936.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'),
  path.join(root, 'tests', 'round13936-playlist-to-watch-later-names-which-reason-kept-a-row-out.browser.cjs'));

const baseBundle = (function () {
  const head = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = head.match(BUNDLE);
  return m ? m[0] : null;
})();
const treeBundle = named();
const before = baseBundle || treeBundle;
const file = path.join(root, treeBundle);
let s = fs.readFileSync(file, 'utf8');

const WHY = '      function plLaterWhy13936(dup, full) {';
const OLD_A = '      btn(T("To Watch later"), "", function () {';
const NEW_A = '      // Round 13936 (queue lane): parking a playlist into Watch later answered every refusal with one sentence naming two\n' +
'      // causes joined by an "or" - "already in Watch later (or the list is full at 50)" - so a list holding 2 of 50 videos was\n' +
'      // told it might be full, and a full list never said how many rows the cap kept out. The chip counts both reasons and\n' +
'      // names the true one, or both with their counts, in Watch later\'s own words.\n' +
'      function plLaterWhy13936(dup, full) {\n' +
'        if (!full) return T("Everything in this playlist is already in Watch later.");\n' +
'        if (!dup) return full + " " + T("left out - Watch later is full at " + LATER_CAP + ".");\n' +
'        return T("{a} already in Watch later, {b} left out - Watch later is full at " + LATER_CAP + ".").replace("{a}", dup).replace("{b}", full);\n' +
'      }\n' +
OLD_A;

const OLD_B = '        if (!nWL) { plSay(dupWL ? T("Those videos are already in Watch later (or the list is full at " + LATER_CAP + ").") : T("Watch later is full at " + LATER_CAP + " videos.")); return; }';
const NEW_B = '        if (!nWL) { plSay(plLaterWhy13936(dupWL, fullWL)); return; }';

const OLD_ROW_KEY = '    "Those videos are already in Watch later (or the list is full at 50).": [';
const NEW_ROWS =
'    "Everything in this playlist is already in Watch later.": ["इस प्लेलिस्ट का सब कुछ पहले से बाद के लिए सेव है.", "આ પ્લેલિસ્ટમાં બધું પહેલેથી પછી માટે સેવ છે."],\n' +
'    "{a} already in Watch later, {b} left out - Watch later is full at 50.": ["{a} पहले से बाद के लिए सेव, {b} छोड़े गए - बाद में देखें 50 पर भर गया है.", "{a} પહેલેથી પછી માટે સેવ, {b} બાકી રહ્યા - પછી જુઓ 50 પર ભરાઈ ગયું છે."],';

if (s.indexOf(WHY) >= 0) {
  console.log('prep: parking a playlist into Watch later already names which reason kept a row out');
} else {
  for (const [old, label] of [[OLD_A, 'the To Watch later chip anchor'], [OLD_B, 'the refusal branch']]) {
    if (s.indexOf(old) < 0) throw new Error(label + ' was not found');
  }
  {
    const lines = s.split('\n');
    const at = lines.findIndex(function (l) { return l.indexOf(OLD_ROW_KEY) === 0; });
    if (at < 0) throw new Error('the two-cause row was not found');
    lines[at] = NEW_ROWS;
    s = lines.join('\n');
  }
  s = s.replace(OLD_A, NEW_A).replace(OLD_B, NEW_B);
  fs.writeFileSync(file, s);
  execFileSync('node', ['--check', file], { cwd: root, stdio: 'inherit' });
  console.log('prep: parking a playlist into Watch later names which reason kept a row out');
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

const NOTE_TITLE = '## Round 13936 - parking a playlist into Watch later names which reason kept a row out';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'playlists.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The playlist card\'s "To Watch later" chip skips rows the list already holds and stops at the 50-row cap. When it parked\n' +
'nothing it answered both reasons with one sentence - "Those videos are already in Watch later (or the list is full at 50)." -\n' +
'so a list holding 2 of 50 videos was told it might be full, and a full list never said how many rows the cap kept out.\n\n' +
'Measured before, on the built page: a playlist whose two videos were both already parked into a list of 2, and the same\n' +
'playlist against a full list of 50. The first named a full list that was not full; the second named no count at all.\n\n' +
'Now the chip counts both reasons - the rows already parked, and the rows the cap kept out - and says the true one, or both\n' +
'with their counts: "Everything in this playlist is already in Watch later." when the list has room, "2 left out - Watch\n' +
'later is full at 50." when the cap is the reason, and "1 already in Watch later, 1 left out - Watch later is full at 50."\n' +
'when both are. The dead two-cause row is gone from the string table so it cannot be reused. Its queue twin, "Those videos\n' +
'are already in the queue (or the queue is full at 50).", is already unreferenced and can go the same way in a later round.\n\n' +
'Guard: `tests/round13936-playlist-to-watch-later-names-which-reason-kept-a-row-out.browser.cjs` drives the real chip in\n' +
'all three states and refuses any answer that names a reason that is not true there, or that drops one of the counts.\n';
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
const FILES = ['index.html', newBundle, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/playlists.md', 'scripts/prep-13936.cjs',
  'tests/round13936-playlist-to-watch-later-names-which-reason-kept-a-row-out.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13936.py', head].concat(FILES).concat([before]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before);
console.log('patch scripts/patch-13936.py');
