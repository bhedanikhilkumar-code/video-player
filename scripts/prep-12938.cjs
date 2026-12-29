// Round 12938 (w11): re-apply the round onto whatever main is now, relink, regenerate the patch module against the base it
// applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The mechanism: one label per video ("titleFor or Video <id>"), held in one place, and all three find cards match against
// it. 12934 and 12935 repaired two of them one at a time; the notes finder searched neither the title nor the id.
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

const ANCHOR = '  window.__vpFoldHi = function (t) { return String(t || "").toLowerCase().replace(/[\\u0901\\u0902\\u093C\\u0A81\\u0A82\\u0ABC\\u200C\\u200D]/g, ""); };\n';
const HELPER = ANCHOR
  + '  /* Round 12938 (w11): one name per video, held in one place. Every find card shows each hit as "name - time text",\n'
  + '     and the name is the video title or, when the app has no title for it, "Video <id>". Three of the four cards matched\n'
  + '     against something else - the moments finder and the timed-notes finder against the title alone (repaired one at a\n'
  + '     time in 12934 and 12935), the notes finder against the note text alone - so a row could not be found by the name it\n'
  + '     displayed. The label and its folded form live here now, and the cards match against these. The global finder\n'
  + '     (round 388) already searched this label and is deliberately untouched. */\n'
  + '  window.__vpFindLabel = function (id) { return titleFor(id) || (T("Video ") + id); };\n'
  + '  window.__vpFindLabelFolded = function (id) { return window.__vpFoldHi(window.__vpFindLabel(id)); };\n';

const OLD_M = '        /* Round 12934 (w11): this finder searched the video title only, and a result row whose video has no title shows\n'
  + '           "Video <id>" - so typing the name the row itself displayed answered "No moments match.". It searches the\n'
  + '           name it shows now, the same label the app\'s global finder has always used (titleFor or "Video <id>"). The\n'
  + '           timestamped-notes finder carries the same line and is not touched here; it is its own component. */\n'
  + '        var vt = window.__vpFoldHi(titleFor(id) || (T("Video ") + id));\n';
const NEW_M = '        var vt = window.__vpFindLabelFolded(id); // round 12938: the one label every finder shows and searches\n';

const OLD_T = '        /* Round 12935 (w11): the twin of round 12934. The row below shows titleFor or "Video <id>", and this line searched\n'
  + '           the title alone - so typing the name the row itself displayed answered "No timed notes match.". It searches\n'
  + '           the label it shows now, the one the moments finder (12934) and the global finder already use. */\n'
  + '        var vt = window.__vpFoldHi(titleFor(id) || (T("Video ") + id));\n';
const NEW_T = '        var vt = window.__vpFindLabelFolded(id); // round 12938: the one label every finder shows and searches\n';

const OLD_N = '        var fv5612 = foldRun5612(v), fi5612 = fv5612.folded.indexOf(fq5612); if (fi5612 < 0) return;\n'
  + '        var at5612 = fv5612.starts[fi5612], end5612 = fv5612.ends[fi5612 + fq5612.length - 1];\n';
const NEW_N = '        var fv5612 = foldRun5612(v), fi5612 = fv5612.folded.indexOf(fq5612);\n'
  + '        /* Round 12938 (w11): this card searched the note text alone, so the video name its own rows display - a title,\n'
  + '           or "Video <id>" when the app has no title - found nothing. The name is searched through the same label the other\n'
  + '           finders use; when the hit is the name rather than the words, the row shows the note\'s opening instead of an\n'
  + '           empty cut where the match would have been. */\n'
  + '        var byName5612 = fi5612 < 0;\n'
  + '        if (byName5612 && window.__vpFindLabelFolded(id).indexOf(fq5612) < 0) return;\n'
  + '        var at5612 = byName5612 ? 0 : fv5612.starts[fi5612], end5612 = byName5612 ? 0 : fv5612.ends[fi5612 + fq5612.length - 1];\n';

if (s.indexOf('window.__vpFindLabelFolded = function') >= 0) {
  console.log('prep: the one label already exists');
} else {
  for (const [o, n, label] of [[ANCHOR, HELPER, 'helper'], [OLD_M, NEW_M, 'moments'], [OLD_T, NEW_T, 'timed notes'], [OLD_N, NEW_N, 'notes']]) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('edit site ' + label + ' was found ' + c + ' times, expected 1');
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: one label for every finder, and all three cards match against it');
}

const NOTE_TITLE = '## Round 12938 - one label for every finder, so each searches the name it shows';
const NOTE = '\n' + NOTE_TITLE + '\n\n'
+ 'Four find cards each search one store and show every hit as "name - time text". The name is the video title, or\n'
+ '"Video <id>" when the app has no title for it. Three of the cards matched against something else: the moments finder and\n'
+ 'the timed-notes finder against the title alone (repaired one at a time in 12934 and 12935), and the notes finder against\n'
+ 'the note text alone, so neither the title nor the id its rows display could find a row - measured on the base: "chorus"\n'
+ 'found the note, "Known" (the title its row showed) answered "No notes match.", and the id answered the same.\n\n'
+ 'This round stops the one-at-a-time repair. The label and its folded form live in one helper beside __vpFoldHi, and the\n'
+ 'three cards match against it. The global finder (round 388) already searched this label and is deliberately untouched: a\n'
+ 'round that touches a working surface to make it consistent is the kind of tidying that breaks things.\n\n'
+ 'The proof is one guard for the three cards rather than three: each card is asked the words it holds, the title a row\n'
+ 'shows, and the id a row shows when the title is unknown. A fourth card added later inherits the rule or fails this test.\n\n'
+ 'Guard: tests/round12938-one-label-for-every-finder.browser.cjs. Red on the base on the notes card\'s title search, green\n'
+ 'with the mechanism.\n';

{
  const notePath = cwd + '/docs/lane-notes/w11.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/w11.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE); console.log('prep: appended the round\'s section to docs/lane-notes/w11.md'); }
}
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const m = t.match(/\| \[w11\.md\]\(lane-notes\/w11\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the w11 row was not found in the lane-notes index');
  const want = '| [w11.md](lane-notes/w11.md) | ' + (Number(m[1]) + 1) + ' |';
  if (t.indexOf(want) < 0) {
    t = t.replace(m[0], want);
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index row for w11.md moved from ' + m[1] + ' to ' + (Number(m[1]) + 1) + ', and the total rose with it');
  } else console.log('prep: the lane-notes index already counts the round\'s section');
}
{
  const numPath = cwd + '/rounds/NUMBERS.md';
  const line = '| 12938 | w11 | 2026-12-20 | Round 12938 (w11): one label for every finder, so each searches the name it shows |';
  const have = fs.readFileSync(numPath, 'utf8');
  if (have.indexOf(line) >= 0) console.log('prep: rounds/NUMBERS.md already carries the round');
  else { fs.writeFileSync(numPath, have.replace(/\s*$/, '\n') + line + '\n'); console.log('prep: recorded the round in rounds/NUMBERS.md'); }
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

const TEST = 'tests/round12938-one-label-for-every-finder.browser.cjs';
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/w11.md',
  'rounds/NUMBERS.md',
  'scripts/prep-12938.cjs',
  'scripts/land-12938.sh',
  TEST,
  'scripts/patch-12938.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12938.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12938.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12938.py');
