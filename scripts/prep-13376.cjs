// Round 13376 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against the
// base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// UI round: two cuts in the playlists card lose whole playlists. savePlaylistsInner named a count, and the storage
// listener's own repair cut to 30 with no sentence at all - the worse of the two, because it runs when nobody is saving.
// One helper names the playlists that went and says it once per distinct loss.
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

const SAVE_OLD = `          try {
            toast(cut7644.length === 1
              ? T("The playlist list keeps 30 at most - {name} was left out of this save.").replace("{name}", String((cut7644[0] && cut7644[0].name) || ""))
              : T("The playlist list keeps 30 at most - {n} playlists were left out of this save.").replace("{n}", cut7644.length));
          } catch (eCut7644) {}`;
const SAVE_NEW = '          plSayCut13376(cut7644);';
const SLICE_OLD = '      var mergedPl7473 = plMerge7473(next, basePl7473, playlists).slice(0, PL_MAX);';
const SLICE_NEW = '      var fullPl13376 = plMerge7473(next, basePl7473, playlists);\n' +
  '      plSayCut13376(fullPl13376.slice(PL_MAX));\n' +
  '      var mergedPl7473 = fullPl13376.slice(0, PL_MAX);';
const HELPERS = `  /* Round 13376 (playlists lane): two cuts in this card lose whole playlists and only one of them said anything.
     savePlaylistsInner named a count - "2 playlists were left out" - and the storage listener's own repair cut to 30 with
     no sentence at all, which is the worse of the two because it runs when nobody is saving. One helper names the
     playlists that went, in the shape the per-video memory sentence one card over already uses, and says it once per
     distinct loss: the same set dropped again is the same news, a different set is news a person can act on. */
  var plCutSaid13376 = "";
  function plCutLine13376(cut) {
    var names = cut.map(function (p) { return String((p && p.name) || ""); });
    if (cut.length === 1) return T("The playlist list keeps 30 at most - {name} was left out of the list.").replace("{name}", names[0]);
    return T("The playlist list keeps 30 at most - {name} and {n} more were left out of the list.")
      .replace("{name}", names[0]).replace("{n}", String(cut.length - 1));
  }
  function plSayCut13376(cut) {
    if (!cut || !cut.length) return;
    var key = cut.map(function (p) { return String((p && p.name) || ""); }).join("|");
    if (key === plCutSaid13376) return;
    plCutSaid13376 = key;
    try { toast(plCutLine13376(cut)); } catch (e) {}
  }
`;
const TR_SING_OLD = '"The playlist list keeps 30 at most - {name} was left out of this save.": [';
const TR_SING_NEW = '"The playlist list keeps 30 at most - {name} was left out of the list.": ["प्लेलिस्ट सूची में 30 तक ही रह सकती हैं - {name} सूची में बाहर रह गई.", "પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} યાદીમાં બહાર રહી ગઈ."]';
const TR_ANCHOR = TR_SING_NEW + ',';
const TR_NEW = '\n    "The playlist list keeps 30 at most - {name} and {n} more were left out of the list.": ["प्लेलिस्ट सूची में 30 तक ही रह सकती हैं - {name} और {n} और सूची में बाहर रह गईं.", "પ્લેલિસ્ટ યાદીમાં 30 સુધી જ રહી શકે - {name} અને {n} વધુ યાદીમાં બહાર રહી ગઈ."],';

if (s.indexOf('function plSayCut13376(') >= 0) {
  console.log('prep: the playlist cap already names what it dropped');
} else {
  // The silent cut is here, not at the merge: the listener slices the incoming copy to 30 before merging, so a playlist
  // the other tab wrote is dropped on the way in and the merge never sees an overflow. The slice is lifted out and named.
  const RD_START = '      var next = a.filter(function (p) { return p && typeof p.name === "string" && Array.isArray(p.items); })';
  const rdStart = s.indexOf(RD_START);
  if (rdStart < 0) throw new Error('the listener read site was not found');
  const RD_END = '\n      });';
  const rdEnd = s.indexOf(RD_END, rdStart);
  if (rdEnd < 0) throw new Error('the listener read site has no closing');
  const rdText = s.slice(rdStart, rdEnd + RD_END.length);
  const rdNew = rdText.replace('next = a.filter', 'incoming13376 = a.filter').replace('.slice(0, PL_MAX)', '')
    + '\n      plSayCut13376(incoming13376.slice(PL_MAX));'
    + '\n      var next = incoming13376.slice(0, PL_MAX);';
  s = s.slice(0, rdStart) + rdNew + s.slice(rdEnd + RD_END.length);
  for (const [o, n] of [[SAVE_OLD, SAVE_NEW], [SLICE_OLD, SLICE_NEW], ['function savePlaylistsInner() {', HELPERS + 'function savePlaylistsInner() {']]) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  // The translation table packs several rows onto one line, so the new row goes in after the entry it belongs to,
  // not after the line: find the plural row, then the end of its array value.
  const singAt = s.indexOf(TR_SING_OLD);
  if (singAt < 0) throw new Error('the singular translation row was not found');
  const singEnd = s.indexOf('],', singAt);
  if (singEnd < 0) throw new Error('the singular translation row has no closing array');
  s = s.slice(0, singAt) + TR_SING_NEW + s.slice(singEnd + 1);
  const at = s.indexOf(TR_ANCHOR);
  if (at < 0) throw new Error('the replaced singular translation row was not found');
  const end = s.indexOf('],', at);
  if (end < 0) throw new Error('the singular translation row has no closing array');
  s = s.slice(0, end + 2) + '\n' + TR_NEW + s.slice(end + 2);
  // The old plural row named a count and nothing uses it now; leaving it behind is a row no code can spell.
  const TR_PL_OLD = '"The playlist list keeps 30 at most - {n} playlists were left out of this save.": [';
  const plAt = s.indexOf(TR_PL_OLD);
  if (plAt < 0) throw new Error('the old plural translation row was not found');
  const plEnd = s.indexOf('],', plAt);
  if (plEnd < 0) throw new Error('the old plural translation row has no closing array');
  s = s.slice(0, plAt) + s.slice(plEnd + 3);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the playlist cap names what it dropped, on both cuts');
}

// The release this round cuts: one minor step above whatever the base carries, patch pinned at 0 (the desk's rollover:
// minor runs 0-9, then the major goes up). Read from the base the round lands on.
{
  const pkgPath = cwd + '/package.json';
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
  if (!m) throw new Error('package.json version is not x.y.z: ' + pkg.version);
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

const NOTE_TITLE = '## Round 13376 - the playlist cap names what it dropped, on both cuts';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Two cuts in this card can drop whole playlists, and only one of them said anything.\n\n' +
'Measured on the tip: savePlaylistsInner, when two tabs\' saves collide and the merge holds more than 30, names a count -\n' +
'"The playlist list keeps 30 at most - 2 playlists were left out of this save." - and the storage listener\'s own repair\n' +
'(round 9318) merges and slices to 30 with no sentence at all. The silent one is worse: it runs when nobody is saving, so a\n' +
'playlist can vanish while the person is doing something else.\n\n' +
'The change: one helper names the playlists that went, in the shape the per-video memory sentence one card over already\n' +
'uses - "{name} and {n} more" - and both cuts call it. The singular row is unchanged, so the sentence a person already\n' +
'knows reads the same; the plural row gains a name. The two translation rows follow it, composed from the words already in\n' +
'those rows, so nothing new enters hi or gu.\n\n' +
'It says it once per distinct loss: the same set of playlists dropped again is the same news and is not repeated, and a\n' +
'different set is said, because a loss a person has not been told about is one they cannot act on. The identity is the set\n' +
'of names, not the session and not the write.\n\n' +
'Reading, before and after: with 31 playlists in the store and one saved from the tab, the toast goes from "2 playlists\n' +
'were left out of this save" to "S30 and 1 more were left out of the list"; a StorageEvent that carries 31 while this tab\n' +
'holds none goes from saying nothing to "L31 was left out of the list", repeating the same event says nothing a second\n' +
'time, and a different set says "M31 and 1 more were left out of the list".\n\n' +
'The clause is "of the list", not "of this save", because the repair runs when another tab wrote and the person in front of\n' +
'the screen did not save anything. One sentence that is true on both paths, rather than one that asks a person to work out\n' +
'what another tab did.\n\n' +
'Guard: `tests/round13376-the-playlist-cap-names-what-it-dropped.browser.cjs`. Red on the base on the listener case, which is\n' +
'the silent cut, and on the named plural; green with the repair.\n';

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
// The ledger row, written by the prep because land.py refuses a module that does not declare rounds/NUMBERS.md's base hash.
{
  const led = cwd + '/rounds/NUMBERS.md';
  const day = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const row = '| 13376 | queue | ' + day + ' | Round 13376 (playlists): the playlist cap names what it dropped, on both cuts |';
  const have = fs.readFileSync(led, 'utf8');
  if (have.indexOf('| 13376 | queue |') < 0) {
    fs.writeFileSync(led, have.replace(/\s*$/, '\n') + row + '\n');
    console.log('prep: added the ledger row for 13376');
  } else console.log('prep: rounds/NUMBERS.md already carries the row for 13376');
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
  'scripts/prep-13376.cjs',
  'scripts/land-13376.sh',
  'tests/round13376-the-playlist-cap-names-what-it-dropped.browser.cjs',
  'scripts/patch-13376.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13376.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-13376.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-13376.py');
