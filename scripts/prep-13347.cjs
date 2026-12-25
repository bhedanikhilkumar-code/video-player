// Round 13347 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// UI round: the favourites card's empty state is an icon and one sentence - "No favourites yet. Load a video and tap Add to
// favourites." - and offers nothing. fillList already draws an action row when it is handed emptyActions, and the queue's own
// empty state has used that since it was written; this gives favourites the same one action, in the same words.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

// The Watch later fillList call passes `undefined` where fillList's emptyActions argument goes, and `true` for showAge after
// it. The queue's own empty state already carries the two chips this app offers for "there is nothing here yet", and the first
// of them is the one that fixes an empty Watch later list: paste a link. This passes that same chip, in the same words and with
// the same behaviour, and only when the list is truly empty and the card has a sentence to attach it to - with a search word
// that hides every row the sentence is empty and the fix is the word, not a new link.
const E = [
  [', "later", undefined, true)',
   ', "later", (lib.later.length === 0 && !!laterEmptyMsg()) ? [\n' +
   '      { label: T("Paste a link"), fn: function () { var lb = $("pasteLinkBtn"); if (lb) lb.click(); var li2 = $("link"); if (li2) li2.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "center" }); var inp = $("linkInput"); if (inp) setTimeout(function () { inp.focus(); }, 350); } }\n' +
   '    ] : undefined, true)'],
];
// The release this round cuts: one minor step above whatever the base carries, patch pinned at 0 (the desk's rollover:
// minor runs 0-9, then the major goes up). Read from the base the round lands on, so a lane that lands first simply moves
// the step, and the desk refuses an already-published version before the push.
{
  const pkgPath = cwd + '/package.json';
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
  if (!m) throw new Error('package.json version is not x.y.z: ' + pkg.version);
  // The tag is `v<major>.<minor>` with a single-digit minor (scripts/release-version.mjs refuses v50.10), so the step
  // rolls over: 49.9.0 is followed by 50.0.0, not 49.10.0.
  const minorNext = Number(m[2]) + 1;
  const want = minorNext > 9 ? (Number(m[1]) + 1) + '.0.0' : m[1] + '.' + minorNext + '.0';
  for (const rel of ['package.json', 'package-lock.json']) {
    const fp = cwd + '/' + rel;
    let t = fs.readFileSync(fp, 'utf8');
    const hits = t.split('"version": "' + pkg.version + '"').length - 1;
    if (!hits) { console.log('prep: ' + rel + ' does not carry ' + pkg.version); continue; }
    fs.writeFileSync(fp, t.split('"version": "' + pkg.version + '"').join('"version": "' + want + '"'));
    console.log('prep: ' + rel + ' version ' + pkg.version + ' -> ' + want + ' (' + hits + ' place(s))');
  }
}

if (s.indexOf('lib.later.length === 0 && !!laterEmptyMsg()') >= 0) {
  console.log('prep: the Watch later card already offers the way in');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the Watch later card offers the way in');
}

const NOTE_TITLE = '## Round 13347 - the Watch later card offers the way in';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The Watch later card answered an empty list with an icon and one sentence - "Nothing saved for later yet. Load a video and\n' +
'tap Watch later." - and nothing to do either half with. Measured on the tip with an empty library: #laterList held one\n' +
'`<p class="lib-empty">` and no button.\n\n' +
'The change is one surface and it uses the mechanism already in the file: fillList draws a `.lib-empty-acts` row when it is\n' +
'handed `emptyActions`, and the queue\'s own empty state has passed it since it was written. The Watch later call passed\n' +
'`undefined` in that position and passes the queue\'s own chip now - the same words ("Paste a link", already translated) and\n' +
'the same behaviour: press the paste-link control, scroll the link box into view, put the cursor in it. showAge, the argument\n' +
'after it, is untouched.\n\n' +
'Why it is conditional: the argument is passed only when `lib.later.length === 0` and `laterEmptyMsg()` has something to say.\n' +
'With a video saved there is a row and no empty state; with a filter or a search word hiding every row the sentence names the\n' +
'filter or goes quiet, and a link chip there would name the wrong fix.\n\n' +
'The archive list in the same card is not in this round: it is a different list with its own sentence and its own control\n' +
'("Nothing archived yet. Tap \ud83d\udce5 on a Watch later row to park a video here."), and it is filled only when a Watch later\n' +
'row is archived, so the action that fixes it is the one on a row. It keeps its state unchanged, and the lane note says so.\n\n' +
'Reading, before and after, on the same empty library: #laterList goes from one child (the icon and the sentence) to two (the\n' +
'sentence plus a .lib-empty-acts row holding one button reading "Paste a link"), and pressing it leaves\n' +
'document.activeElement at #linkInput. With one saved video the card has its row and no action row, and with one saved video\n' +
'and a search word that matches nothing there is neither a sentence nor a chip.\n\n' +
'Guard: `tests/round13347-the-watch-later-card-offers-the-way-in.browser.cjs`. Red on the base on "and offers the way in",\n' +
'green with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/library.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/library.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/library.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[library\.md\]\(lane-notes\/library\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the library row was not found in the lane-notes index');
  const want = '| [library.md](lane-notes/library.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for library.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1));
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
// The ledger row. Round 13309's shape: the prep writes it and the patch module carries it, because land.py now refuses a
// landing whose module does not declare rounds/NUMBERS.md's base hash - the row land writes would otherwise arrive in a file
// no patch script authorised. Idempotent by number, so a re-prep on a tree that already has it changes nothing.
{
  const led = cwd + '/rounds/NUMBERS.md';
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const row = '| 13347 | queue | ' + day + ' | Round 13347 (playlists): the Watch later card offers the way in |';
  const have = fs.readFileSync(led, 'utf8');
  if (have.indexOf('| 13347 | queue |') < 0) {
    fs.writeFileSync(led, have.replace(/\s*$/, '\n') + row + '\n');
    console.log('prep: added the ledger row for 13347');
  } else console.log('prep: rounds/NUMBERS.md already carries the row for 13347');
}
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    if (html2.indexOf('"' + currentBundle + '"') < 0) throw new Error('index.html does not point at ' + currentBundle);
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + currentBundle + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === currentBundle) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + currentBundle + ' -> ' + want + ' and relinked index.html');
    console.log('recorded ' + want + ' in scripts/bundles.manifest');
    newBundle = want;
  }
}
const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(f); console.log('prep: removed stray ' + f);
}

const files = [
  'index.html',
  'package.json',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'rounds/NUMBERS.md',
  'docs/lane-notes/library.md',
  'scripts/prep-13347.cjs',
  'scripts/land-13347.sh',
  'tests/round13347-the-watch-later-card-offers-the-way-in.browser.cjs',
  'scripts/patch-13347.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13347.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-13347.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-13347.py');
