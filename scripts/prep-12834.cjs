// Round 12834 (playlists lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against
// the base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch). Every edit is applied
// by pattern and is idempotent, so a second run on an already-prepared tree changes nothing.
//
// The defect: two of the queue row's three write paths ignored saveLib()'s answer, so a refused write was announced as
// a success. The row's own Remove chip checks it (round 12803); the Move up/down chips and the drag reorder did not, and
// wrote "Moved up/down: ..." and "Queue order updated." over the list saveLib had already put back.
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
  ['    saveLib(); renderLib();\n    // Round 11106 (w16): a person moving a row with the chips heard nothing about the move',
   '    /* Round 12834 (playlists lane): saveLib() already restores every list and says the one refusal sentence when the store\n       refuses a write (round 9445). This path ignored that answer and wrote "Moved up/down: ..." over it, so the queue\'s\n       status line claimed a move the list underneath had already been put back from. */\n    if (saveLib() === false) { renderLib(); return; }\n    renderLib();\n    // Round 11106 (w16): a person moving a row with the chips heard nothing about the move'],
  ['          saveLib(); renderLib();\n          var mm = $("queueModeMsg"); if (mm) mm.textContent = T("Queue order updated.");',
   '          /* Round 12834 (playlists lane): same as the chips above - a refused write has already been answered by saveLib(),\n             and "Queue order updated." over it describes a queue the store never took. */\n          if (saveLib() === false) { renderLib(); return; }\n          renderLib();\n          var mm = $("queueModeMsg"); if (mm) mm.textContent = T("Queue order updated.");'],
];

if (s.indexOf('if (saveLib() === false) { renderLib(); return; }') >= 0) {
  console.log('prep: both queue ordering paths already read the answer');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('a queue ordering path was found ' + c + ' times, expected 1: ' + o.slice(0, 60));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the move chips and the drag reorder no longer announce a write the store refused');
}

const NOTE_TITLE = '## Round 12834 - the queue row does not announce a move the store refused';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The queue row has three write paths and only one of them read the answer. Remove checks it - `if (okLib7435_1 !== false)\n' +
'toastUndo(...)` - which is round 12803\'s shape and is the reference the other two should have had. The Move up/down chips\n' +
'(`moveQueued`) and the drag reorder (`onUp`) called `saveLib()` and went on to announce the move: "Moved down: <name> -\n' +
'Video n of t" on the queue\'s status line, and "Queue order updated." from the drag.\n\n' +
'That line is not a toast. A toast goes away; a status line stays, describing a queue the app is not in, next to a list\n' +
'that visibly contradicts it. And `saveLib` already answers a refusal - since round 9445 it restores every list from what\n' +
'the store holds and says the one refusal sentence - so the success sentence was a second, false answer on top of the true\n' +
'one.\n\n' +
'Measured with the store simulated as refusing: the store still held ["One","Two","Three"] while the chips\' line read\n' +
'"Moved down: One - Video 2 of 3" and the drag\'s line read "Queue order updated.". Both paths were announced-write bugs,\n' +
'not repaint bugs: nothing moved in the store and both said it did.\n\n' +
'The instrument is a stub, and the guard\'s header says so: `Storage.prototype.setItem` throws for the library key, which is\n' +
'how a blocked, private-mode or revoked store behaves. A store filled to the byte is not a refusal for these writes - a\n' +
'same-size replacement frees its own space, and the row\'s Remove still succeeded on a full store - so filling it measured\n' +
'nothing and is not what this round rests on.\n\n' +
'The repair is to read the answer in both paths and return before writing the success sentence; the refusal is already\n' +
'said, once, by `saveLib`. No new T() keys and no second phrasing for the same failure.\n\n' +
'The drag IS measured. The grip\'s pointer listeners are on the grip itself (with `setPointerCapture`), not on the document,\n' +
'so the guard dispatches `pointerdown`, `pointermove` and `pointerup` on the grip. It runs that drag first with a healthy\n' +
'store as a control and asserts the row actually moved (["One","Two","Three"] -> ["Two","One","Three"]), so a grip that\n' +
'cannot move anything cannot pass by saying nothing; then it stubs the store and drags again. That control is the answer to\n' +
'the lane\'s known trap, and it is why the drag is covered here rather than left as an argued repair.\n\n' +
'Guard: `tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs`. Red on the base (rc=1, "a refused move\n' +
'does not say the row moved: the line reads \"Moved down: One - Video 2 of 3\""), green with the repair.\n';

const NOTE_EXTRA = '\n' +
'A note for the next lane, from a claim this one took by accident: scripts/land.py --number --lane <lane> claims what it\n' +
'prints, so using it to look a number up takes that number and holds it until the landing or a break. The allocator is\n' +
'right to do it - a number picked and not claimed is how two lanes collide - but the read is a write, and the number is\n' +
'spent on whatever else the lane was doing. If a number is taken that way, fetch its claim ref, confirm the lane, and\n' +
'release it with --break-claim N --lane <lane> --why, rather than leaving a gap nobody can use.\n';


{
  const notePath = cwd + '/docs/lane-notes/queue.md';
  const have = fs.existsSync(notePath) ? fs.readFileSync(notePath, 'utf8') : '';
  if (have.indexOf(NOTE_TITLE) >= 0) console.log('prep: docs/lane-notes/queue.md already carries the round\'s section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE + NOTE_EXTRA); console.log('prep: appended the round\'s section to docs/lane-notes/queue.md'); }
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
    if (!total) throw new Error('the lane-notes section total was not found');
    t = t.replace(/^(\d+) sections in all/m, String(Number(total[1]) + 1) + ' sections in all');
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
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-12834.cjs',
  'scripts/land-12834.sh',
  'tests/round12834-the-queue-row-does-not-announce-a-refused-move.browser.cjs',
  'scripts/patch-12834.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12834.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12834.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12834.py');
