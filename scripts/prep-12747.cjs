// Round 12747 (queue lane): re-apply the whole round onto whatever main is now, relink, regenerate the patch module
// against the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Idempotent.
//
// The defect: removing the playing row from the queue took the up-next countdown with it. upnextBegin() had an early
// branch for qPos < 0 that called playNext() and returned, so the next video started the instant the video ended - no
// bar, nothing to cancel - while the strip had been promising "Plays after this: B, C". Measured on the tip, queue of
// three, A playing, A's row removed, A finished: 700 ms later Video B was playing and the bar was never shown.
// The repair: upnextPeek() honours the removal pointer (qAfter) the way __vpQNextStart292 already does, and
// upnextBegin() falls through to the bar when that pointer has a row; only a video that is not in the queue and has no
// remembered row keeps the immediate path.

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
const MARK = 'var n = (qPos < 0 && qAfter >= 0) ? qAfter : qPos + 1;';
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

const cachePath = cwd + '/.git/vp-round-12747.txt';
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

const PEEK_OLD =
'    var n = qPos + 1; if (n >= lib.queue.length) { if (!queueModes.repeat) return -2; n = 0; }\n';
const PEEK_NEW =
'    // Round 12747 (queue lane): the removal pointer is where the queue will start when the playing row is no longer in\n' +
'    // it - the rule __vpQNextStart292 uses for the strip and playNext uses for the advance. Without it the bar could not\n' +
'    // name the row that is really next after a Remove of the playing row, and upnextBegin skipped the bar entirely.\n' +
'    var n = (qPos < 0 && qAfter >= 0) ? qAfter : qPos + 1;\n' +
'    if (n >= lib.queue.length) { if (!queueModes.repeat) return -2; n = 0; }\n';
const BEGIN_OLD =
'    if (qPos < 0) { if (!playNext()) playQueueAt(0); return; }\n';
const BEGIN_NEW =
'    // Round 12747 (queue lane): this branch used to jump straight to the next video whenever the playing row was not in\n' +
'    // the queue, so removing the playing row took the countdown with it and the next video started the moment this one\n' +
'    // ended, with nothing to cancel. When the removal pointer has a row, the end now goes through the bar like any other\n' +
'    // end; only a video that is not in the queue and has no remembered row keeps the immediate path.\n' +
'    if (qPos < 0 && qAfter < 0) { if (!playNext()) playQueueAt(0); return; }\n';

if (s.indexOf('var n = (qPos < 0 && qAfter >= 0) ? qAfter : qPos + 1;') >= 0) {
  console.log('prep: the countdown already survives removing the playing row');
} else {
  if (s.split(PEEK_OLD).length - 1 !== 1) throw new Error('upnextPeek was not found exactly once');
  if (s.split(BEGIN_OLD).length - 1 !== 1) throw new Error('upnextBegin\'s early branch was not found exactly once');
  s = s.replace(PEEK_OLD, PEEK_NEW).replace(BEGIN_OLD, BEGIN_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the up-next countdown survives removing the playing row');
}

// The lane's own section. Appended to the queue lane's note when this round lands after the grip round, written as the
// file when it lands first - the two rounds share one note file and this script must work either way.
const NOTE =   "## Removing the playing row took the up-next countdown with it (round 12747)\n" +
  "\n" +
  "The countdown is the app's only chance to cancel an auto-next: \"Up-next countdown: 5s\" is the default, and when a video\n" +
  "ends the bar names the next one and counts down before it plays. `upnextBegin()` had an early branch for `qPos < 0` -\n" +
  "the playing row is no longer in the queue - that called `playNext()` straight away and returned. So after a Remove of\n" +
  "the playing row, the next video started the instant the video ended: no bar, nothing to cancel, while the strip had been\n" +
  "promising \"Plays after this: Video B, Video C\" the whole time.\n" +
  "\n" +
  "Measured on the tip, queue of three, A playing, A's row removed, then A finished: 700 ms later Video B was playing and\n" +
  "the bar had never been shown.\n" +
  "\n" +
  "The repair gives that path the same bar. `upnextPeek()` honours the removal pointer (`qAfter`) the way\n" +
  "`__vpQNextStart292()` already did for the strip and `playNext()` does for the advance, and `upnextBegin()` falls through\n" +
  "to the bar when that pointer has a row. Only a video that is not in the queue and has no remembered row keeps the old\n" +
  "immediate path, because that is a different promise (the strip still names the queue's first row there, and making that\n" +
  "count down as well would change a behaviour nothing here measured).\n" +
  "\n" +
  "The guard is `tests/round12747-the-countdown-survives-removing-the-playing-row.browser.cjs`. Red on the base on \"the\n" +
  "up-next bar appears at the end even though the playing row was removed\", green with the repair, and it holds both ends:\n" +
  "nothing starts while the bar counts, and the row the bar named is the row that plays after it.\n" +
  "\n" +
  "Two traps. First, the state needs a Remove of the *playing* row; a Remove of any other row goes through the bar as usual,\n" +
  "which is why a guard that removes a different row measures nothing. Second, the fake player's finish is enough here -\n" +
  "unlike the skip-watched state - because the end of a video is what the app reads, not a watched mark.\n";
{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf('(round 12747)') >= 0) console.log('prep: docs/lane-notes/queue.md already carries this section');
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
  'scripts/prep-12747.cjs',
  'scripts/land-12747.sh',
  'tests/round12747-the-countdown-survives-removing-the-playing-row.browser.cjs',
  'scripts/patch-12747.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12747.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12747.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12747.py');
