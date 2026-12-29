// Round 13338 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// UI round: the playlists card's empty state is an icon and a sentence that already names the fix ("Fill the queue, type a
// name above and tap Save") and offers nothing to do. It gains the one action that starts it - a chip named with the field's
// own words, "Playlist name", which puts the cursor in the name box - and only when there is no playlist at all.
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

const E = [
  ['    if (!playlists.length) { plList.appendChild(emptyLi(T("No saved playlists yet. Fill the queue, type a name above and tap Save."), "playlist")); return; }\n',
   '    if (!playlists.length) { plList.appendChild(emptyLi(T("No saved playlists yet. Fill the queue, type a name above and tap Save."), "playlist")); upgradePlEmpty13338(); return; }\n'],
  ['  function makeSortBtn(headingId, sort, items, labelKey) {',
   '  /* Round 13338 (playlists lane, UI): the playlists card answers "what is here" with an icon and one sentence - "No saved\n' +
   '     playlists yet. Fill the queue, type a name above and tap Save." - and offers nothing to do. The sentence already names\n' +
   '     the fix, so the missing part is the step itself: a chip carrying the field\'s own words, "Playlist name", which scrolls\n' +
   '     the name box into view and puts the cursor in it. It is drawn only when there is no playlist at all; with a playlist\n' +
   '     saved the list has rows and no empty state, and with the find box hiding every row the card says so in its own line\n' +
   '     above the list (round 5635) and the fix there is the box, not a new name. */\n' +
   '  function upgradePlEmpty13338() {\n' +
   '    if (!plList || !playlists || playlists.length) return;\n' +
   '    if (plList.querySelector(".lib-empty-acts")) return;\n' +
   '    if (!plList.querySelector(".lib-empty")) return;\n' +
   '    var li = document.createElement("li");\n' +
   '    var row = document.createElement("div"); row.className = "lib-empty-acts";\n' +
   '    var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.id = "plEmptyName13338";\n' +
   '    b.textContent = T("Playlist name");\n' +
   '    b.addEventListener("click", function () {\n' +
   '      var inp = $("plName"); if (!inp) return;\n' +
   '      try { inp.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "center" }); } catch (e) {}\n' +
   '      try { inp.focus(); } catch (e2) {}\n' +
   '    });\n' +
   '    row.appendChild(b); li.appendChild(row); plList.appendChild(li);\n' +
   '  }\n' +
   '  function makeSortBtn(headingId, sort, items, labelKey) {'],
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

if (s.indexOf('function upgradePlEmpty13338()') >= 0) {
  console.log('prep: the playlists card already offers the way to name one');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the playlists card offers the way to name one');
}

const NOTE_TITLE = '## Round 13338 - the playlists card offers the way to name one';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'This card\'s empty state was one icon and one sentence, and the sentence already names the fix: "No saved playlists yet.\n' +
'Fill the queue, type a name above and tap Save." Measured on the tip with an empty library: #plList held exactly that\n' +
'`<p class="lib-empty">` and no button, so a person was told three steps and given none of them.\n\n' +
'The change is one surface: when there is no playlist at all, the empty state carries one chip, "Playlist name" - the\n' +
'name box\'s own aria-label and the picker\'s own placeholder, already translated - which scrolls #plName into view and\n' +
'puts the cursor in it. Nothing else moves: the sentence stays as it was, the row order, the find box and the "no playlist\n' +
'matches this search" line above the list (round 5635) are untouched.\n\n' +
'Why it is conditional: with a playlist saved the list has rows and there is no empty state at all; when the find box\n' +
'hides every row, the card says which box did it in its own line and the fix there is the box, so a "Playlist name" chip\n' +
'would name the wrong step. The chip is drawn only when `playlists.length` is 0.\n\n' +
'Reading, before and after, on the same empty library: #plList goes from one child (the .lib-empty icon and sentence) to\n' +
'two (.lib-empty plus a .lib-empty-acts row holding one button reading "Playlist name"), and pressing it leaves\n' +
'document.activeElement at #plName. With one saved playlist the card has a row and no action row.\n\n' +
'Guard: `tests/round13338-the-playlists-card-offers-the-way-to-name-one.browser.cjs`. Red on the base on "and offers the\n' +
'one action that starts it", green with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/playlists.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/playlists.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/playlists.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[playlists\.md\]\(lane-notes\/playlists\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the playlists row was not found in the lane-notes index');
  const want = '| [playlists.md](lane-notes/playlists.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1));
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
// The ledger row. Round 13309's shape: the prep writes it and the patch module carries it, because land.py now refuses a
// landing whose module does not declare rounds/NUMBERS.md's base hash - the row land writes would otherwise arrive in a file
// no patch script authorised. Idempotent by number, so a re-prep on a tree that already has it changes nothing.
{
  const led = cwd + '/rounds/NUMBERS.md';
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const row = '| 13338 | queue | ' + day + ' | Round 13338 (playlists): the empty playlists card offers the way to name one |';
  const have = fs.readFileSync(led, 'utf8');
  if (have.indexOf('| 13338 | queue |') < 0) {
    fs.writeFileSync(led, have.replace(/\s*$/, '\n') + row + '\n');
    console.log('prep: added the ledger row for 13338');
  } else console.log('prep: rounds/NUMBERS.md already carries the row for 13338');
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
  'docs/lane-notes/playlists.md',
  'scripts/prep-13338.cjs',
  'scripts/land-13338.sh',
  'tests/round13338-the-playlists-card-offers-the-way-to-name-one.browser.cjs',
  'scripts/patch-13338.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13338.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-13338.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-13338.py');
