// Round 14122 (queue lane): the shortcut list said "h - Save to favourites" and on a local file h shows the file player's
// keys. Both are true, so the row says both. Idempotent; the target is asserted in the bundle that carries it.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/keyh';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-14122.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round14122-the-shortcut-row-for-h-says-both-things.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');
const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');

const LABEL = 'Save to favourites on a YouTube video; on a local file, the file player\'s keys';
const MARK = '// Round 14122: the row for h names both meanings';
if (s1.indexOf(LABEL) >= 0) {
  console.log('prep: the row for h already says both things');
} else {
  const OLD = "['fav','h','Save to favourites']";
  if (s1.indexOf(OLD) < 0) throw new Error('app-1 does not carry the h row of the shortcut list this round edits');
  s1 = s1.replace(OLD, "// Round 14122: the row for h names both meanings - favourites on a YouTube video, the file player's keys on a local file.\n" + "['fav','h','" + LABEL.replace(/'/g, "\\'") + "']");
  console.log('prep: the row for h says both things');
}
{
  const DICT_ANCHOR = '   "Save to favourites": ["पसंदीदा में सेव करें", "મનપસંદમાં સાચવો"],\n';
  if (s1.indexOf(DICT_ANCHOR) < 0) throw new Error('app-1 does not carry the dictionary row this round anchors on');
  if (s1.indexOf('"' + LABEL + '"') < 0 || s1.indexOf(LABEL + '": [') < 0) {
    const ROW = '   "' + LABEL + '": ["YouTube वीडियो पर पसंदीदा में सेव करें; लोकल फ़ाइल पर फ़ाइल प्लेयर की कुंजियाँ", "YouTube વીડિયો પર મનપસંદમાં સાચવો; લોકલ ફાઇલ પર ફાઇલ પ્લેયરની કીઓ"],\n';
    s1 = s1.replace(DICT_ANCHOR, DICT_ANCHOR + ROW);
    console.log('prep: the row is in the dictionary');
  }
}
fs.writeFileSync(p1, s1);
execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });

const renamed = {};
{
  const want = 'app-1.' + crypto.createHash('sha1').update(fs.readFileSync(p1, 'utf8')).digest('hex').slice(0, 10) + '.js';
  renamed[tree1] = want;
  if (want === tree1) console.log('prep: ' + tree1 + ' did not move');
  else { fs.writeFileSync(path.join(root, want), fs.readFileSync(p1, 'utf8')); fs.unlinkSync(p1); console.log('prep: renamed ' + tree1 + ' -> ' + want); }
}
{
  let h2 = html();
  for (const [oldName, newName] of Object.entries(renamed)) {
    if (oldName === newName) continue;
    if (h2.indexOf('"' + oldName + '"') < 0) throw new Error('index.html does not point at ' + oldName);
    h2 = h2.replace('"' + oldName + '"', '"' + newName + '"');
  }
  fs.writeFileSync(path.join(root, 'index.html'), h2);
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (renamed[parts[0]]) return renamed[parts[0]] + ' ' + renamed[parts[0]].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
}
for (const f of fs.readdirSync(root)) {
  if (!/^app-[1-5]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (html().indexOf('"' + f + '"') >= 0) continue;
  const tracked = execFileSync('git', ['ls-files', '--', f], { cwd: root, encoding: 'utf8' }).trim();
  if (!tracked) { fs.unlinkSync(path.join(root, f)); console.log('prep: swept the stray bundle ' + f); }
}

const NOTE_TITLE = '## Round 14122 - the shortcut list says what h does on both players';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'launching.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Measured on 2026-12-25 with a 30 s local file playing and the toast queue empty: pressing h shows "Keys: J/L 10s, O repeat,\n' +
'U undo jump, T time, I info" - the file player\'s own help - while the shortcut list in the help card said "Save to\n' +
'favourites". Both are real: with a YouTube video loaded the same key clicks #favBtn, and on a local file it shows the file\n' +
'player keys.\n\n' +
'The row now names both, in English, Hindi and Gujarati, and no key changes.\n\n' +
'Two readings of this came before the right one, both from the toast queue: a toast that is already on screen queues the\n' +
'next one, so a probe that presses a key straight after loading a file reads the previous note and calls the key dead. Wait\n' +
'for the toast to leave the screen before pressing, then watch the node.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/launching.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[launching\.md\]\(lane-notes\/launching\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the launching row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], '| [launching.md](lane-notes/launching.md) | ' + sections + ' |'); fs.writeFileSync(idx, t); console.log('prep: the launching row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const want = process.env.VP_VERSION || '';
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  if (want) {
    // The launcher reads the next free version off origin's version refs and passes it here, so a prep never derives a bump
    // of its own - two lanes carrying 50.9.0 is what that costs.
    if (pkg.version !== want) {
      fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + want + '"'));
      console.log('prep: package.json version ' + pkg.version + ' -> ' + want + ' (allocated)');
    }
  } else {
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already) {
    const bumped = step(basePkg.version);
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
  }
}

const new1 = namedIn(html(), B1, 'app-1 bundle');
const FILES = ['index.html', new1, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/launching.md', 'scripts/prep-14122.cjs',
  'tests/round14122-the-shortcut-row-for-h-says-both-things.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-14122.py', head].concat(FILES).concat([before1]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1);
console.log('patch scripts/patch-14122.py');
