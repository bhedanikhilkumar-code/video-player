// Round 12869 (queue lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against the
// base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the up-next strip rebuilds from a MutationObserver watching childList on the queue list, so it follows adds,
// removes and reorders but not a queue MODE. Switching Repeat on at the last row left the strip hidden while the queue
// wrapped to its first row (round 12773's rule), so the same state reached two ways answered differently.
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
  ['    function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; build(); }, 120); }\n',
   '    function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; build(); }, 120); }\n' +
   '    /* Round 12869 (queue lane): the observer below follows nodes, and a queue mode is not a node. The strip is the only\n' +
   '       surface that has to be told, so it publishes its own debounced rebuild and the mode switch calls it. */\n' +
   '    window.__vpUpNext3Refresh = schedule;\n'],
  ['      vpSafeSet475("vp-queue-modes.v1", JSON.stringify(queueModes));\n      renderQueueModeMsg();\n    });',
   '      vpSafeSet475("vp-queue-modes.v1", JSON.stringify(queueModes));\n      renderQueueModeMsg();\n' +
   '      /* Round 12869 (queue lane): Repeat changes what plays after the last row and Shuffle changes which rows are next,\n' +
   '         and neither moves a node in the queue list, so the strip kept describing the queue as it was before the\n' +
   '         switch. Same state reached by a reload answered correctly, which is how this was found. */\n' +
   '      if (window.__vpUpNext3Refresh) window.__vpUpNext3Refresh();\n    });'],
];

if (s.indexOf('window.__vpUpNext3Refresh') >= 0) {
  console.log('prep: the strip already follows a queue mode change');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the mode switch now refreshes the up-next strip, and the strip publishes its rebuild');
}

const NOTE_TITLE = '## Round 12869 - the up-next strip follows Repeat queue when it is switched on';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The up-next strip ("Plays after this:") is rebuilt by a MutationObserver watching `childList` on the queue list, so it\n' +
'follows every add, remove and reorder. A queue MODE is not a node: switching Repeat queue on at the last row left the\n' +
'strip hidden, while round 12773 had given it the wrap rule that makes the first rows follow. Same state, two routes, two\n' +
'answers - seeded with Repeat on at load the strip reads One, Two, Three at the last row, and switched on live it read\n' +
'nothing.\n\n' +
'Measured on the base: queue of three, last row playing, Repeat off - strip hidden (the truth there). Press Repeat queue:\n' +
'store `vp-queue-modes.v1` reads repeat true, and the strip is still hidden. Seeded with Repeat on, the same position reads\n' +
'One, Two, Three, which is the promise the round holds it to.\n\n' +
'The repair publishes the strip\'s own debounced rebuild (`window.__vpUpNext3Refresh`) and calls it from the queue-mode\n' +
'switch, next to `renderQueueModeMsg()`. Shuffle takes the same call for the same reason - it changes which rows are next\n' +
'without moving a node - and that half is argued, not asserted: the bag is random, so a guard would have to read the app\'s\n' +
'own shuffle state to say what the strip should show, and this round does not reach for that.\n\n' +
'Guard: `tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs`. Three steps: Repeat off at the\n' +
'last row the strip hides, switched on it names One, Two, Three, switched off again it hides. Red on the base on the middle\n' +
'step, green with the repair.\n';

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
  'scripts/prep-12869.cjs',
  'scripts/land-12869.sh',
  'tests/round12869-the-strip-follows-repeat-queue-when-it-is-switched-on.browser.cjs',
  'scripts/patch-12869.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12869.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12869.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12869.py');
