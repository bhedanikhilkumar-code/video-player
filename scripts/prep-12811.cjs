// Round 12811 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: the Practice circuit's loop picker carried each loop's position in the video's saved-loop list. Another tab
// saving that video's loops reorders them under the open card, so the choice moves to a different loop. Measured: two
// loops, First (0:01-0:05) and Second (0:10-0:20); Second chosen, the other tab saved the same two reversed, the card
// repainted, and the picker named First. A circuit built from that press would hold the wrong loop.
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

const A_OLD = '(practiceLoops[curId] || []).forEach(function (lp, i) { var o = document.createElement("option"); o.value = String(i); o.textContent = lp.name + " \u00b7 " + fmt(lp.a) + " - " + fmt(lp.b); picker.appendChild(o); });';
const A_NEW = '// Round 12811 (playlists lane): the picker carried each loop\'s position in the list, so another tab saving this video\'s\n      // loops reordered them under the open card and the choice moved to a different loop - measured: "Second" chosen, the\n      // list reversed, and the picker named "First". A loop is a range, so the choice is keyed to the loop itself.\n      (practiceLoops[curId] || []).forEach(function (lp) { var o = document.createElement("option"); o.value = "lp:" + lp.name + "\\u0000" + lp.a + "\\u0000" + lp.b; o.textContent = lp.name + " \u00b7 " + fmt(lp.a) + " - " + fmt(lp.b); picker.appendChild(o); });';
const B_OLD = 'var lp = picker.value !== "" && (practiceLoops[curId] || [])[Number(picker.value)];';
const B_NEW = 'var lp = picker.value !== "" && (practiceLoops[curId] || []).filter(function (x) { return "lp:" + x.name + "\\u0000" + x.a + "\\u0000" + x.b === picker.value; })[0];';

if (s.indexOf('o.value = "lp:"') >= 0) {
  console.log('prep: the circuit loop picker already keeps the loop it names');
} else {
  for (const [o, n, name] of [[A_OLD, A_NEW, 'the picker options'], [B_OLD, B_NEW, 'the Add loop resolve']]) {
    if (s.split(o).length - 1 !== 1) throw new Error(name + ' was not found exactly once');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the circuit loop picker keeps the loop it names');
}

const NOTE_TITLE = '## Round 12811 - the circuit loop picker keeps the loop it names, and the positional count';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The Practice circuit card\'s loop picker carried each loop\'s position in the video\'s saved-loop list: options were\n' +
'`String(i)`, the previous choice was restored as that index, and Add loop resolved it with\n' +
'`(practiceLoops[curId] || [])[Number(picker.value)]`. The list is persisted under `vp-practice-loops.v1` and the other\n' +
'tab\'s merge replaces it, so it can change under the open card.\n\n' +
'Measured on the tip: two loops - "First" (0:01-0:05) and "Second" (0:10-0:20). Open the card, pick "Second", and\n' +
'another tab saves the same two in the reverse order. The card repaints and the picker names "First": a press on Add\n' +
'loop would put the wrong range in the circuit.\n\n' +
'The repair keys the option to the loop itself - its name and its range - rather than its name alone or its position.\n' +
'A loop is a range, so a name is only as stable as whatever wrote it and two loops can share one; the range makes the\n' +
'identity. A loop that no longer exists leaves the picker on its placeholder instead of pointing at whatever took its\n' +
'place. No new T() keys.\n\n' +
'This closes the positional-selection count for this lane. Four sites in the bundle had the shape - an option value\n' +
'built from an index and the choice resolved by that index:\n\n' +
'1. the Add to playlist picker - safe by construction, not by luck: it keeps the choice as `data-pl-name` and\n' +
'   re-derives the index on every render (round 10179);\n' +
'2. the Compare playlists panel - fixed in round 12784;\n' +
'3. the Session run sheet - fixed in round 12798;\n' +
'4. this one.\n\n' +
'One look-alike is deliberately excluded: the ws joint modal builds `String(i)` options over a fixed two-item array of\n' +
'direction names and indexes that same fixed array, so the position is the identity there. The ws byte-lane picker is\n' +
'also excluded, and the reason is semantic rather than mechanical: its list is computed from the file the WAV inspector\n' +
'analyzed, not from stored state another tab can change, and a byte lane index means nothing across two files, so\n' +
'restoring "lane 5" into another file\'s lanes is not a choice carried to the wrong item but a choice that does not\n' +
'exist in the new context. A count that inflates itself is worth less than one that says what it left out and why.\n\n' +
'The guard is `tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs`. It picks a loop, lets\n' +
'another tab reverse the list, repaints the card, and requires the picker to still name the chosen loop. Red on the\n' +
'base on "the picker still names the loop that was chosen: it names First", green with the repair.\n';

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
  'scripts/prep-12811.cjs',
  'scripts/land-12811.sh',
  'tests/round12811-the-circuit-loop-picker-keeps-the-loop-it-names.browser.cjs',
  'scripts/patch-12811.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12811.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12811.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12811.py');
