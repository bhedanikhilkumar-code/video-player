// Round 12710 (queue lane): re-apply the whole round onto whatever main is now, relink, regenerate the patch module
// against the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is
// applied by pattern and is idempotent, so a second run on an already-prepared tree changes nothing. The bundle is found
// through index.html, so a relink upstream does not break it.
//
// The defect: round 12471 lifted the queue's paint out of the library repaint into paintQueue12471 so a queue edit
// stopped repainting Recently watched and Watch later - and the reorder controls (decorateQueue) stayed behind in the
// library repaint. Remove a row, or undo a removal, and every remaining row is painted by the queue-only painter with
// no drag grip and no up/down chips: 4 grips and 8 move chips became 0 and 0 on a queue of four, and the undo brought
// the row back without the controls. The repair keeps the cheap paint and puts the decoration back on it, and
// decorateQueue becomes idempotent so the library repaint that follows does not stack a second set on each row.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

// Start from main: this script is the round's whole tree, so a moved base is re-applied here rather than refused later.
// Untracked files (this script, the guard, the land script, the lane note) survive a reset; the tracked files the round
// edits are restored and edited again below.
quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');

const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const DECORATE_OLD =
'  function decorateQueue() {\n' +
'    Array.prototype.forEach.call(queueList.children, function (li, idx) {\n' +
'      if (!li.querySelector || !li.querySelector(".lib-open")) return;\n' +
'      li.dataset.qi = idx;\n';

const DECORATE_NEW =
'  function decorateQueue() {\n' +
'    Array.prototype.forEach.call(queueList.children, function (li, idx) {\n' +
'      if (!li.querySelector || !li.querySelector(".lib-open")) return;\n' +
'      // Round 12710 (queue lane): the queue-only painter decorates the rows it paints, and the library repaint that\n' +
'      // called it decorates again a few lines later - so a row that already carries its controls is left alone. Without\n' +
'      // this, every full repaint added a second grip and a second pair of chips to every row.\n' +
'      if (li.querySelector(".q-move")) return;\n' +
'      li.dataset.qi = idx;\n';

const PAINT_OLD =
'    if (typeof updateQueueTime === "function") updateQueueTime();\n' +
'  }\n' +
'  function fillList(';

const PAINT_NEW =
'    if (typeof updateQueueTime === "function") updateQueueTime();\n' +
'    // Round 12710 (queue lane): this painter is the whole of a queue edit since round 12471, and the reorder controls\n' +
'    // are added by decorateQueue, which used to run only on the library repaint. Removing a row therefore painted the\n' +
'    // rows that were left with no drag grip and no up/down chips, and the undo put the row back without them: the queue\n' +
'    // could not be reordered at all until something else repainted the library. Measured on the tip, a queue of four:\n' +
'    // 4 grips and 8 move chips, then 0 and 0 after one Remove, still 0 and 0 after its Undo.\n' +
'    if (typeof decorateQueue === "function") decorateQueue();\n' +
'  }\n' +
'  function fillList(';

if (s.indexOf('if (li.querySelector(".q-move")) return;') >= 0 && s.indexOf('    if (typeof decorateQueue === "function") decorateQueue();\n  }\n  function fillList(') >= 0) {
  console.log('prep: the queue-only painter already decorates its rows');
} else {
  if (s.split(DECORATE_OLD).length - 1 !== 1) throw new Error('decorateQueue was not found exactly once');
  if (s.split(PAINT_OLD).length - 1 !== 1) throw new Error('the end of paintQueue12471 was not found exactly once');
  s = s.replace(DECORATE_OLD, DECORATE_NEW).replace(PAINT_OLD, PAINT_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the queue-only painter decorates its rows, and decorateQueue no longer stacks a second set');
}

// The lane's own section. Written here rather than carried as an untracked file, so this script is the round's whole
// tree in any sandbox: a reset leaves an untracked file alone, but a fresh clone of a lane's sandbox never had it.
const NOTE = 
  "## The queue-only painter took the reorder controls with it (round 12710)\n\nRound 12471 lifted the queue's paint out of the library repaint into `paintQueue12471`, so a queue edit stopped repainting\nRecently watched and Watch later. `decorateQueue`, which adds the drag grip and the up and down chips to every row, stayed\nbehind in the library repaint. Every row painted by the queue-only path - a Remove, its Undo, and the same on the row that\nis playing - therefore came back with no grip and no chips.\n\nMeasured on the tip, a queue of four: 4 grips and 8 move chips; after one Remove, 3 rows, 0 grips, 0 chips; after its\nUndo, 4 rows and still 0 and 0. The queue cannot be reordered at all until something else repaints the whole library, and\nthe grip's own name (\"Drag to reorder: ...\") goes with it, so a screen reader user loses the control rather than its look.\n\nThe repair keeps the cheap paint and puts the decoration on it: `paintQueue12471` ends with `decorateQueue()`, and\n`decorateQueue` skips a row that already carries `.q-move`. The second half is load-bearing - the library repaint calls\n`paintQueue12471` and then `decorateQueue` again, so without the skip every full repaint stacked a second grip and a second\narrow pair on every row, and the fix would have traded a missing control for a doubled one.\n\nThe guard is `tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs`. Red on the base on \"the\nrow dQw4w9WgXcQ carries its drag grip after a row was removed (got 0)\", green with the repair. Two mutations, each red on a\ndifferent line: dropping the `decorateQueue()` call reddens the removal step; dropping the `.q-move` skip reddens the very\nfirst paint with 2 grips per row.\n\nTwo traps worth keeping. First, the removal path looks like a repaint, so a probe that removes a row and then drags it\npasses by doing nothing - the drag helper's own `if (!grip) return` reads as success, and the row simply never moves.\nSecond, the up-next strip is built from `lib.queue` and rebuilt by a MutationObserver on the queue list, so this hole never\nreached it: a sweep that measures the strip after a removal comes back clean and says nothing about the rows.\n\nRuled out in the same measurement, so nobody repeats them: the strip lists the three rows after the playing one in queue\norder, a chip plays exactly its own row, removing the playing row makes it name the row that took its place and Next plays\nthat row, a drag reorder is followed by the strip and by Next alike, and the countdown bar names the row Next plays. The\ndrag path still does not shift the removal pointer (`qAfter`) the way the arrow chips do through `moveQueued` (round 3282),\nbut both the strip and Next read that one pointer, so the two surfaces agree with each other; not a defect this round.\nOpen question for a later round: with \"Repeat queue\" on and the last row playing, the strip hides while the countdown bar\nsays \"Next in 5s: Video A\" and then plays it - two surfaces disagreeing about the same fact in the same second.\n";
;
{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : null;
  if (have !== NOTE) { fs.writeFileSync(notePath, NOTE); console.log('prep: wrote docs/lane-notes/queue.md'); }
  else console.log('prep: docs/lane-notes/queue.md is already the round\'s section');
}

// The lane-note index: one row and the total that is the sum of the rows. Re-applied here because the reset above
// restores the tracked index; the lane's own section is an untracked new file and survives.
{
  const idx = cwd + '/docs/lane-notes.md';
  let t = fs.readFileSync(idx, 'utf8');
  const row = '| [queue.md](lane-notes/queue.md) | 1 |';
  if (t.indexOf(row) < 0) {
    const anchor = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) | 3 |';
    if (t.split(anchor).length - 1 !== 1) throw new Error('the lane-notes index row to insert before was not found exactly once');
    const newRow = '| [queue.md](lane-notes/queue.md) | 1 | The queue and the up-next strip: the reorder controls the queue-only painter dropped after a removal and its undo, what the strip promises, and what this lane ruled out. |\n';
    t = t.replace(anchor, newRow + anchor);
    // The total is the sum of the rows, so it is read rather than typed: another lane's note may have raised it since
    // this round was written, and a hardcoded 1467 would then either fail or (worse) write a total that is one short.
    const total = t.match(/^(\d+) sections in all/m);
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
    fs.writeFileSync(idx, t);
    console.log('prep: the lane-notes index carries the queue row and the new total');
  } else {
    console.log('prep: the lane-notes index already carries the queue row');
  }
}

// The rename relink does, done here (scripts/vp-relink.cjs refuses while any other app-N bundle sits beside the one
// being relinked, and every tree carries app-2..5): rename to the content hash, point index.html at the new name,
// record it in scripts/bundles.manifest, and leave the old name gone.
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

// The files this round carries, in the order the patch module declares them. The patch module is regenerated here,
// against the base this run applied to, so a moved main does not leave it declaring an older base's hashes.
const files = [
  'index.html',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-12710.cjs',
  'scripts/land-12710.sh',
  'tests/round12710-the-queue-keeps-its-reorder-controls-after-a-removal.browser.cjs',
  'scripts/patch-12710.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12710.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12710.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12710.py');
