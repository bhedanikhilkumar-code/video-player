// Round 12748 (queue lane): re-apply the whole round onto whatever main is now, relink, regenerate the patch module
// against the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Idempotent.
//
// The defect: the queue's line sums the rows it holds and takes off the part of the playing video already watched - but
// only while that video's row is still in the queue. Remove the row and the video plays on while the total stops
// counting it, so "ends ~" jumps earlier by exactly the time the video still has to run, while the rows below keep
// their "starts ~" tags, which include it. Measured on the tip, three ten-minute rows, the first playing with a minute
// left, its row removed: "about 20 min · ends ~12:07 PM" while its own last row was tagged "~11:58 AM" and runs ten
// minutes - a queue that ends before its last video is over.
// The repair counts what is left of the playing video when its row is not in the queue, the way paintQueueStarts
// already does for the tags.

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
const MARK = 'var dOut12748 = infoCache[curId] && infoCache[curId].dur;';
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

const cachePath = cwd + '/.git/vp-round-12748.txt';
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

const CLOCK_OLD =
'        if (typeof vidRepN === "number" && vidRepN > 1) secs += (vidRepN - 1) * dCur;\n' +
'      }\n' +
'    }\n' +
'    var sp = prefs.speed > 0 ? prefs.speed : 1;\n';
const CLOCK_NEW =
'        if (typeof vidRepN === "number" && vidRepN > 1) secs += (vidRepN - 1) * dCur;\n' +
'      }\n' +
'    } else if (curId) {\n' +
'      // Round 12748 (queue lane): the playing video is not in the queue at all - its row was removed, or it was loaded\n' +
'      // from the link box - and this total left it out entirely, so "ends ~" jumped earlier by exactly the time the\n' +
'      // video still has to run while the rows below kept their own "starts ~" tags, which include it. Measured on the\n' +
'      // tip, three ten-minute rows, the first playing with a minute left, its row removed: the queue claimed to end\n' +
'      // before its own last row was over. Count what is left of it, the way paintQueueStarts already does for the tags.\n' +
'      var dOut12748 = infoCache[curId] && infoCache[curId].dur;\n' +
'      if (!(typeof dOut12748 === "number" && dOut12748 > 0)) { var hiOut12748 = histDurQ11365[curId]; if (typeof hiOut12748 === "number" && hiOut12748 > 0) dOut12748 = hiOut12748; }\n' +
'      if (typeof dOut12748 === "number" && dOut12748 > 0) secs += Math.max(0, dOut12748 - Math.min(Math.floor(curTime), dOut12748));\n' +
'    }\n' +
'    var sp = prefs.speed > 0 ? prefs.speed : 1;\n';

if (s.indexOf('var dOut12748 = infoCache[curId]') >= 0) {
  console.log('prep: the queue clock already counts what is left of the playing video');
} else {
  if (s.split(CLOCK_OLD).length - 1 !== 1) throw new Error('the end of updateQueueTime\'s subtraction was not found exactly once');
  s = s.replace(CLOCK_OLD, CLOCK_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the queue clock counts what is left of the playing video when its row is gone');
}

// The lane's own section. Appended to the queue lane's note when this round lands after the grip round, written as the
// file when it lands first - the two rounds share one note file and this script must work either way.
const NOTE =   "## The queue's end clock lost the playing video when its row was removed (round 12748)\n" +
  "\n" +
  "The queue's line sums the rows it holds and takes off the part of the playing video already watched - but only while\n" +
  "that video's row is still in the queue. Remove the row and the video plays on while the total stops counting it, so\n" +
  "\"ends ~\" jumps earlier by exactly the time the video still has to run. The rows below keep their \"starts ~\" tags,\n" +
  "which do include that time, so the line above can claim the queue ends before its own last row has finished.\n" +
  "\n" +
  "Measured on the tip, three ten-minute rows, the first playing with a minute left, its row removed: \"2 videos in queue \u00b7\n" +
  "about 20 min \u00b7 ends ~12:07 PM\" while its own last row was tagged \"~11:58 AM\" and runs ten minutes.\n" +
  "\n" +
  "The guard is `tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs`, and the way it is written matters\n" +
  "more than the fix: it does not compare the clock to a stopwatch, it reads two numbers off the same screen - the last\n" +
  "remaining row's \"starts ~\" tag and the queue's \"ends ~\" clock - and requires the end to be at least the last row's\n" +
  "start plus its length. A guard built on the player's reported time would have measured the fake: the same seed read\n" +
  "\"about 3 min\" before a Remove in one run and \"about 2 min\" in the next, because a later infoDelivery reports the end\n" +
  "of the video and the subtraction then takes the whole length off. The contradiction assertion cannot drift that way.\n" +
  "\n" +
  "The repair is one branch in `updateQueueTime`, next to the subtraction it already does: when the playing video's row is\n" +
  "not in the queue, count what is left of it - `infoCache` first, then the history row's learned length - the same two\n" +
  "sources `paintQueueStarts` uses for the tags.\n";
{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf('(round 12748)') >= 0) console.log('prep: docs/lane-notes/queue.md already carries this section');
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
  'scripts/prep-12748.cjs',
  'scripts/land-12748.sh',
  'tests/round12748-the-queue-ends-after-its-last-row-starts.browser.cjs',
  'scripts/patch-12748.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12748.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12748.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12748.py');
