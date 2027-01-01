// Round 12773 (queue lane): re-apply the whole round onto whatever main is now, relink, regenerate the patch module
// against the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Idempotent.
//
// The defect: with Repeat queue on, the up-next strip ("Plays after this:") slices the queue from the row after the
// playing one and hides itself when that slice is empty. The countdown bar names the row the queue will actually play,
// through upnextPeek(), which wraps to the first row when Repeat is on - the same rule playNext applies. At the last
// row the two surfaces therefore disagreed on one screen: measured on the tip with a queue of four, the strip was
// hidden while the bar read "Next in 4s: Video A", and Video A then played. The repair gives the strip the same wrap:
// when the slice would be empty and Repeat queue is on, it takes the first three rows from the top. Shuffle is left
// alone (the strip reads the bag; the bar says "a shuffled pick" because the bag is random) and Repeat off is left
// alone (hiding is the truth there - the page says the queue finished).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

// Cost, not output. A landing call runs this script inside its own budget, and on a blobless clone (--filter=blob:none)
// every `git show HEAD:app-1...js` is a network fetch of eleven megabytes. So: the fetch always runs (it is small and it
// is how a moved main is seen), the reset runs only when the tree is not already this round at the tip, and the old
// bundle's name and hash are read off the working tree when it is still there, with a small cache in .git for the runs
// where it is not. What the script prints, and every byte it produces, is unchanged.
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const MARK = 'if (start >= lib.queue.length && queueModes.repeat && lib.queue.length) next = lib.queue.slice(0, 3);';
const appliedNow = () => {
  const named = bundleName();
  if (!named) return false;
  try { return fs.readFileSync(cwd + '/' + named, 'utf8').indexOf(MARK) >= 0; } catch (e) { return false; }
};
quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
const tip = run('git rev-parse origin/main');
const atTip = run('git rev-parse HEAD') === tip;
const applied = appliedNow();
if (atTip && applied) {
  console.log('prep: the tree is already this round at the tip, so nothing is fetched over and nothing is reset');
} else {
  quiet('git reset --hard ' + tip);
}
const base = run('git rev-parse HEAD');

const cachePath = cwd + '/.git/vp-round-12773.txt';
let oldBundle = null, oldSha = null;
{
  const named = bundleName();
  // The base's bundle is the one index.html names, when the round has not been applied yet: read it off the tree.
  if (named && !applied) {
    oldBundle = named;
    oldSha = crypto.createHash('sha256').update(fs.readFileSync(cwd + '/' + named)).digest('hex');
  } else {
    try {
      const cached = fs.readFileSync(cachePath, 'utf8').trim().split(' ');
      if (cached.length === 2 && /^app-1\.[0-9a-f]+\.js$/.test(cached[0])) { oldBundle = cached[0]; oldSha = cached[1]; }
    } catch (e) {}
    if (!oldBundle) {
      oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
      if (!oldBundle) throw new Error('the base index.html names no bundle');
      oldSha = crypto.createHash('sha256').update(execSync('git cat-file blob HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');
    }
  }
  try { fs.writeFileSync(cachePath, oldBundle + ' ' + oldSha + '\n'); } catch (e) {}
}

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const STRIP_OLD =
'        var start = (typeof window.__vpQNextStart292 === "function" && window.__vpQNextStart292() >= 0) ? window.__vpQNextStart292() : ((typeof qPos === "number" && qPos >= 0) ? qPos + 1 : 0);\n' +
'        next = lib.queue.slice(start, start + 3);\n';

const STRIP_NEW =
'        var start = (typeof window.__vpQNextStart292 === "function" && window.__vpQNextStart292() >= 0) ? window.__vpQNextStart292() : ((typeof qPos === "number" && qPos >= 0) ? qPos + 1 : 0);\n' +
'        // Round 12773 (queue lane): with Repeat queue on the queue wraps to its first row, which is the row the countdown\n' +
'        // bar names through upnextPeek - but this slice stopped at the end and the strip hid itself, so the bar counted\n' +
'        // down to a video the strip said was not coming. Measured on the tip, queue of four, last row playing, Repeat on:\n' +
'        // the strip hidden while the bar read "Next in 4s: Video A", and Video A then played. The wrap is playNext\'s rule.\n' +
'        if (start >= lib.queue.length && queueModes.repeat && lib.queue.length) next = lib.queue.slice(0, 3);\n' +
'        else next = lib.queue.slice(start, start + 3);\n';

if (s.indexOf('if (start >= lib.queue.length && queueModes.repeat && lib.queue.length) next = lib.queue.slice(0, 3);') >= 0) {
  console.log('prep: the strip already wraps when Repeat queue is on');
} else {
  if (s.split(STRIP_OLD).length - 1 !== 1) throw new Error('the strip\'s slice was not found exactly once');
  s = s.replace(STRIP_OLD, STRIP_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the strip wraps when Repeat queue is on');
}

// The lane's own section. Appended to the queue lane's note when this round lands after the grip round, written as the
// file when it lands first - the two rounds share one note file and this script must work either way.
const NOTE = "## With Repeat queue on, the strip said nothing followed while the bar said the first row did (round 12773)\n" +
"\n" +
"The up-next strip (\"Plays after this:\") slices the queue from the row after the playing one and hides itself when that\n" +
"slice is empty. The up-next countdown bar names the row the queue will actually play, through `upnextPeek()`, which wraps\n" +
"to the first row when Repeat queue is on - the same rule `playNext` applies at the end of the queue. So at the last row\n" +
"with Repeat on, two surfaces on one screen disagreed in the same second.\n" +
"\n" +
"Measured on the tip, queue of four, last row playing, Repeat queue on: strip hidden, bar \"Next in 4s: Video A\", then\n" +
"Video A playing and the strip back to B, C, D. With Repeat off: both hidden, \"Queue finished. Tap a video to play again.\",\n" +
"and both are right. With one row queued and Repeat on: the bar names that same video, which is what comes back.\n" +
"\n" +
"Which surface was wrong is a measurement, not a preference: the bar matched what played in all three states, and the\n" +
"strip's `build()` simply had no wrap branch. The repair gives it the same one - when the slice would be empty and Repeat\n" +
"is on, take the first three rows from the top. Shuffle is untouched (the strip reads the bag, and the bar says \"a\n" +
"shuffled pick\" because the bag is random) and Repeat off is untouched (hiding is the truth there).\n" +
"\n" +
"A trap for every guard in this area: the fake player's own finish does NOT mark the video watched - the history row it\n" +
"leaves reads done:false - so a guard that seeds a skip-watched state by playing a video to its end with the fake is\n" +
"measuring its own seed. Seed the history row in the app's own shape (id, title, ts, t, dur, done) or drive the app's\n" +
"mark-watched control, never the fake player's end. Measured both ways: a seeded row without t and dur is dropped on\n" +
"load and Skip watched then plays the row it should skip, while the full shape makes Next skip it and play the next one.\n" +
"The guard is `tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs`. Red on the base on \"so the strip is\n" +
"not empty: the strip names nothing while the bar says 'Next in 4s: Video A'\", green with the repair, and its last two\n" +
"cases hold the two states the repair must not change. Mutation: dropping the wrap branch reddens the first case.\n";
{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf('(round 12773)') >= 0) console.log('prep: docs/lane-notes/queue.md already carries this section');
  else { fs.writeFileSync(notePath, have ? have.replace(/\s*$/, '\n\n') + NOTE : NOTE); console.log('prep: wrote this section into docs/lane-notes/queue.md'); }
}

// The lane-note index: the queue row's section count, and the total, which is the sum of the rows. Both are read, not
// typed, because the grip round may or may not have landed first and other lanes move the total too.
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const noteText = fs.readFileSync(cwd + '/docs/lane-notes/queue.md', 'utf8');
  const count = (noteText.match(/^## /gm) || []).length;
  const rowRe = /\| \[queue\.md\]\(lane-notes\/queue\.md\) \| \d+ \|/;
  const totalRe = /^(\d+) sections in all/m;
  if (!totalRe.test(t)) throw new Error('the lane-notes section total was not found');
  if (rowRe.test(t)) {
    const before = t.match(rowRe)[0];
    const after = '| [queue.md](lane-notes/queue.md) | ' + count + ' |';
    if (before !== after) {
      t = t.replace(rowRe, after);
      t = t.replace(totalRe, (m, n) => String(Number(n) + (count - Number(before.match(/\| (\d+) \|/)[1]))) + ' sections in all');
    }
  } else {
    const anchor = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 3 |';
    if (t.split(anchor).length - 1 !== 1) throw new Error('the lane-notes index row to insert before was not found exactly once');
    t = t.replace(anchor, '| [queue.md](lane-notes/queue.md) | ' + count + ' | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, the strip that said nothing followed while the countdown bar named the next row, and what this lane ruled out. |\n' + anchor);
    t = t.replace(totalRe, (m, n) => String(Number(n) + 1) + ' sections in all');
  }
  fs.writeFileSync(idx, t);
  console.log('prep: the lane-notes index says the queue note holds ' + count + ' section(s)');
}

// Relink: rename to the content hash, point index.html at the new name, record it in scripts/bundles.manifest.
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) {
    console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  } else {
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
  'docs/lane-notes/queue.md',
  'scripts/prep-12773.cjs',
  'scripts/land-12773.sh',
  'tests/round12773-the-strip-wraps-when-repeat-queue-is-on.browser.cjs',
  'scripts/patch-12773.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12773.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12773.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12773.py');
