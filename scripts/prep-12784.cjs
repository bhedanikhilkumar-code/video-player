// Round 12784 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: the Compare playlists panel built its dropdown with each option's value set to the playlist's position in
// the list, and paint() resolved the choice as playlists[Number(select.value)]. Another tab saving a playlist reorders
// this tab's list under the open panel, so the panel names one playlist and compares against another. The lane wrote the
// rule down itself after round 10179 ("a selection is a playlist, not a position") and applied it to the Add to playlist
// picker and the popover; this panel was the third place and was left.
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

const A_OLD = 'playlists.forEach(function (other, i) { if (other === pl) return; var op = document.createElement("option"); op.value = String(i); op.textContent = other.name; select.appendChild(op); });';
const A_NEW =
'// Round 12784 (playlists lane): the dropdown carried each playlist\'s position in the list, and paint() read the\n' +
'    // playlist at that position. Another tab saving a playlist reorders this list under the open panel, so the panel\n' +
'    // named one playlist and compared against another - measured: gym against hindi, the other tab saved news first,\n' +
'    // and picking the option labelled news compared gym against hindi while the dropdown said news. The choice is the\n' +
'    // playlist\'s name now, and the options are rebuilt from the list the panel is looking at.\n' +
'    function fillOptions() {\n' +
'      var keep = select.value;\n' +
'      select.textContent = "";\n' +
'      playlists.forEach(function (other) { if (other === pl) return; var op = document.createElement("option"); op.value = other.name; op.textContent = other.name; select.appendChild(op); });\n' +
'      var still = Array.prototype.some.call(select.options, function (o) { return o.value === keep; });\n' +
'      if (still) select.value = keep; else if (select.options.length) select.value = select.options[0].value;\n' +
'    }\n' +
'    fillOptions();';
const B_OLD = 'var other = playlists[Number(select.value)]; results.textContent = ""; if (!other) return;';
const B_NEW = 'var other = playlists.filter(function (x) { return x.name === select.value; })[0]; results.textContent = ""; if (!other) return;';
const C_OLD = 'compareDlg202 = dlg; comparePaint202 = paint; document.body.appendChild(dlg); paint();';
const C_NEW = 'compareDlg202 = dlg; comparePaint202 = function () { fillOptions(); paint(); }; document.body.appendChild(dlg); paint();';
const D_OLD = '  function renderPlaylists() {\n    plList.textContent = "";\n    plSortRefresh();';
const D_NEW = '  function renderPlaylists() {\n    plList.textContent = "";\n    plSortRefresh();\n    // Round 12784 (playlists lane): every playlist write and the other tab\'s merge pass this funnel, so the open Compare\n    // panel rebuilds its options and repaints here rather than only when the language changes.\n    if (comparePaint202) comparePaint202();';

if (s.indexOf('function fillOptions() {') >= 0 && s.indexOf('plSortRefresh();\n    // Round 12784 (playlists lane): every playlist write') >= 0) {
  console.log('prep: the Compare panel already keeps the playlist it names');
} else {
  for (const [o, n, name] of [[A_OLD, A_NEW, 'the dropdown build'], [B_OLD, B_NEW, 'the paint resolve'], [C_OLD, C_NEW, 'the repaint hook'], [D_OLD, D_NEW, 'the renderPlaylists funnel']]) {
    if (s.split(o).length - 1 !== 1) throw new Error(name + ' was not found exactly once');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the Compare panel keeps the playlist it names, and rebuilds its options on every playlist repaint');
}

const NOTE_TITLE = '## Round 12784 - the Compare panel keeps the playlist it names';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The Compare playlists panel built its dropdown when it opened, with each option\'s value set to the playlist\'s position\n' +
'in the list, and resolved the choice with `playlists[Number(select.value)]`. That is the trap this lane wrote down after\n' +
'round 10179 - a selection is a playlist, not a position - and the Add to playlist picker and the popover were fixed then.\n' +
'The Compare panel was the third place that remembered a playlist by where it sat, and it was left.\n\n' +
'Measured on the tip: three playlists - gym (Two), hindi (Three), news (Four). Open Compare on gym, pick hindi, and the\n' +
'panel compares against hindi. Another tab then saves the same three in the order news, gym, hindi. The panel\'s dropdown\n' +
'still offers "hindi" and "news" - it never rebuilt its options - and picking "news" now compares gym against hindi:\n' +
'the panel says "news" and the groups read "In both (0) · Only in gym (1) · Only in hindi (1)", with news\'s own video\n' +
'(Four) nowhere on the panel. A person comparing two lists gets a confident wrong answer with nothing on screen to\n' +
'suggest it. The same cause has a second symptom: a playlist another tab adds while the panel is open never enters the\n' +
'dropdown at all.\n\n' +
'The repair keeps the choice by name, the way the picker does, and rebuilds the options from the list the panel is\n' +
'looking at. The rebuild runs from `renderPlaylists`, the funnel every playlist write and the other tab\'s storage merge\n' +
'already pass - the panel already had a repaint function for a language change, so nothing new is introduced, and a path\n' +
'that skips the funnel cannot leave the panel drifting again. No new T() keys.\n\n' +
'The guard is `tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs`. It reads the panel the way a\n' +
'person does: the group the panel heads with a playlist\'s name must hold that playlist\'s videos. Its first assertion -\n' +
'picking hindi before the other tab saves - passes on the base, so the reorder is what reddens it, not a panel broken\n' +
'from the start. Red on the base on "the comparison is against the playlist the panel names: the panel says news and\n' +
'compared [In both (0), Only in gym (1), Only in hindi (1)]", green with the repair.\n';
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
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for playlists.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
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
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/playlists.md',
  'scripts/prep-12784.cjs',
  'scripts/land-12784.sh',
  'tests/round12784-the-compare-panel-keeps-the-playlist-it-names.browser.cjs',
  'scripts/patch-12784.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12784.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12784.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12784.py');
