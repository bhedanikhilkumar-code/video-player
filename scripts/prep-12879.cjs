// Round 12879 (queue lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against the
// base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// The defect: the up-next strip's build() reads the queue and the queue modes, and nothing else, so "Stop after this track"
// - the app saying it will not play the rows that follow - left it naming them anyway. Round 12869 gave the strip a way to
// be refreshed; this round gives it one more fact to read.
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
  ['      if (typeof lib !== "object" || !lib || !Array.isArray(lib.queue) || !lib.queue.length) { host.hidden = true; return; }\n',
   '      if (typeof lib !== "object" || !lib || !Array.isArray(lib.queue) || !lib.queue.length) { host.hidden = true; return; }\n' +
   '      /* Round 12879 (queue lane): the strip answers "what plays after this?", and Stop after this track is the app saying\n' +
   '         the answer is nothing. It read the queue and the queue modes and nothing else, so it went on naming rows that\n' +
   '         will not play, next to the queue line that says it stops. */\n' +
   '      if (stopAfter) { host.hidden = true; return; }\n'],
  ['    $("queueModeMsg").textContent = stopAfter ? T("Stop after this track") + ": " + T("on") + ". " + T("It stops once, then goes back to normal.") : T("Stop after this track") + ": " + T("off") + ".";\n',
   '    $("queueModeMsg").textContent = stopAfter ? T("Stop after this track") + ": " + T("on") + ". " + T("It stops once, then goes back to normal.") : T("Stop after this track") + ": " + T("off") + ".";\n' +
   '      /* Round 12879 (queue lane): the same refresh round 12869 gave the queue-mode switch - this switch changes what plays\n' +
   '         next and moves no node in the queue list either. */\n' +
   '      if (window.__vpUpNext3Refresh) window.__vpUpNext3Refresh();\n'],
];

if (s.indexOf('if (stopAfter) { host.hidden = true; return; }') >= 0) {
  console.log('prep: the strip already hides when the app will stop after this track');
} else {
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the strip hides when Stop after this track is on, and the switch refreshes it');
}

const NOTE_TITLE = '## Round 12879 - the up-next strip hides when the app will stop after this track';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Round 12869 gave the up-next strip a refresh hook, because a queue mode changes what plays next without moving a node.\n' +
'This is the same question with a second trigger, and it was still wrong: "Stop after this track" is the app saying it will\n' +
'not play the rows that follow, and the strip went on saying "Plays after this: Two, Three" beside a queue line that read\n' +
'"Stop after this track: on. It stops once, then goes back to normal."\n\n' +
'Measured on the tip: queue of three, first row playing, strip Two and Three; press Stop after this track, the line says it\n' +
'stops, the strip still names Two and Three. The other routes were measured in the same pass and all follow: deleting the\n' +
'last row leaves the strip naming the one that remains, Clear queue hides it, and playing a playlist rebuilds it for the\n' +
'new queue. So the strip follows every route that moves the queue, and the one it missed was a mode - twice, in two rounds.\n\n' +
'The repair is the strip\'s own rule applied to one more fact: `build()` hides when nothing follows, and with the stop on\n' +
'nothing does. The switch calls the same `window.__vpUpNext3Refresh` that round 12869 added. The countdown bar is untouched\n' +
'This is now two rounds on one property: a queue mode is not a node. The app has several modes - Repeat queue,\n' +
'Shuffle, Skip Shorts, Stop after this track - and every one of them changes what plays next without moving a node,\n' +
'which is why the strip\'s observer cannot be the whole answer. 12869 found the first, this finds the second.\n\n' +
'Skip Shorts was measured and is not claimed either way. With it switched on the strip did not change, but the app\'s\n' +
'skip rule reads infoCache for a length (qShortAt) and a guard cannot seed that cache, so in the same run I could not\n' +
'show the app would have skipped the row the strip named. Settling it needs a row whose length the app has learned plus\n' +
'the advance path that skips it - its own round, not a line here.\n\n' +
'and stays out of this lane.\n\n' +
'The alternative - naming the stop in the strip rather than hiding - was not taken because the strip\'s job is to answer\n' +
'"what plays after this?" and the queue line above it already says why nothing does; two surfaces saying the same thing in\n' +
'different words is how the Repeat disagreement in 12773 started.\n\n' +
'Guard: `tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs`. Three steps: playing with\n' +
'nothing stopping it the strip names Two and Three, with the stop on it hides while the line says it stops, with the stop off\n' +
'it names them again. Red on the base on the middle step, green with the repair.\n';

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
  'scripts/prep-12879.cjs',
  'scripts/land-12879.sh',
  'tests/round12879-the-strip-hides-when-the-app-will-stop-after-this-track.browser.cjs',
  'scripts/patch-12879.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12879.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12879.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12879.py');
