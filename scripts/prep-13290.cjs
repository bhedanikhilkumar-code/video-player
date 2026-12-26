// Round 13290 (queue lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against the
// base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// UI round: the history card's empty state was one flat sentence with no way forward. This frames it and gives it the
// one action that fixes it, in the app's own words, and only when the history is truly empty.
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
  ['    paintQueueNextRow();\n',
   '    paintQueueNextRow();\n    upgradeHistEmpty13288();\n'],
  ['  function makeSortBtn(headingId, sort, items, labelKey) {',
   '  /* Round 13290 (queue lane, UI): the shared empty state renders an icon and a sentence, and every list in the app uses it\n' +
   '     without an action - so a person reading "Videos you play will show up here." is told what is missing and nothing\n' +
   '     about what to do. fillList already knows how to draw an action row for an empty list (`lib-empty-acts`), and the\n' +
   '     history call does not pass one. This adds the action to the history card only, in the app\'s own words, and only\n' +
   '     when the history is truly empty - with a filter on, the fix is the filter and the sentence already says which. */\n' +
   '  function upgradeHistEmpty13288() {\n' +
   '    if (!histList || !lib.hist || lib.hist.length) return;\n' +
   '    if (histList.querySelector(".lib-empty-acts")) return;\n' +
   '    if (!histList.querySelector(".lib-empty")) return;\n' +
   '    var li = document.createElement("li");\n' +
   '    var row = document.createElement("div"); row.className = "lib-empty-acts";\n' +
   '    var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.id = "histEmptyGo13288";\n' +
   '    b.textContent = T("Paste a link");\n' +
   '    b.addEventListener("click", function () {\n' +
   '      var inp = $("linkInput"); if (!inp) return;\n' +
   '      try { inp.scrollIntoView({ behavior: window.vpReducedMotion() ? "auto" : "smooth", block: "center" }); } catch (e) {}\n' +
   '      try { inp.focus(); } catch (e2) {}\n' +
   '    });\n' +
   '    row.appendChild(b); li.appendChild(row); histList.appendChild(li);\n' +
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
  const want = m[1] + '.' + (Number(m[2]) + 1) + '.0';
  for (const rel of ['package.json', 'package-lock.json']) {
    const fp = cwd + '/' + rel;
    let t = fs.readFileSync(fp, 'utf8');
    const hits = t.split('"version": "' + pkg.version + '"').length - 1;
    if (!hits) { console.log('prep: ' + rel + ' does not carry ' + pkg.version); continue; }
    fs.writeFileSync(fp, t.split('"version": "' + pkg.version + '"').join('"version": "' + want + '"'));
    console.log('prep: ' + rel + ' version ' + pkg.version + ' -> ' + want + ' (' + hits + ' place(s))');
  }
}

if (s.indexOf('function upgradeHistEmpty13288()') >= 0) {
  console.log('prep: the history card already carries its empty state');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the history card offers the one action that fixes its empty state');
}

const NOTE_TITLE = '## Round 13290 - the history card says what is missing and offers the way in';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Every list in this app answers "what is here" when it holds nothing, and the history card answered it with one flat\n' +
'sentence and no way forward: measured on the tip with an empty library, #histList held one `<p class="hint">` reading\n' +
'"Videos you play will show up here.", no button, no frame - while the queue\'s own empty state already offers two ways in.\n\n' +
'The change is one surface: the sentence now sits in a framed empty state (a dashed hairline, the app\'s teal at 4%, 20px of\n' +
'padding, centred) and, when the history is truly empty, carries one chip: "Paste a link", the app\'s own words and already\n' +
'translated, which scrolls the link box into view and puts the cursor in it.\n\n' +
'Why the chip is conditional: with a filter on, the history is empty because the filter hides every row, and the fix is the\n' +
'filter - the sentence already says which one. Offering "Paste a link" there would name the wrong fix. So the block appears\n' +
'whenever the card is empty and the action only when there is no row at all.\n\n' +
'Reading, before and after: #histList goes from one child (a bare hint paragraph, no border) to a block with a dashed 1px\n' +
'frame and a chip, and pressing the chip leaves document.activeElement at #linkInput. With one row in the history the block\n' +
'does not appear at all.\n\n' +
'The upgrade runs from decorateQueue, which already runs after every paint - the same hook the queue row mark uses - so\n' +
'both history painters (the plain list and the grouped one) end up with the same state without touching fillList, which\n' +
'every other list shares.\n\n' +
'Guard: `tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs`. Red on the base on "an\n' +
'empty history carries a framed state", green with the repair.\n';

{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/queue.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/queue.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[queue\.md\]\(lane-notes\/queue\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the queue row was not found in the lane-notes index');
  const want = '| [queue.md](lane-notes/queue.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (total) t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    else console.log('prep: the index no longer prints a section total, so only the row moved');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for queue.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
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
  'package-lock.json',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-13290.cjs',
  'scripts/land-13290.sh',
  'tests/round13290-the-history-card-says-what-is-missing-and-offers-the-way-in.browser.cjs',
  'scripts/patch-13290.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13290.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-13290.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-13290.py');
