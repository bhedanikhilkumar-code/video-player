// Round 12910 (queue lane): re-apply the round onto whatever main is now, relink, regenerate the patch module against the
// base it applied to, and print the plan land.py's --prep reads (base, files, delete, patch).
//
// UI round: the queue list marks the row that is PLAYING and said nothing about the row that is NEXT, so a person reading
// down the queue could not see where playback goes - the strip and the countdown bar name it, the list itself did not.
// The mark is painted from upnextPeek(), the same authority the strip and the bar read, so the three agree by construction.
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

const E_ALL = [
  ['window.__vpUpNext3Refresh();',
   'window.__vpUpNext3Refresh(); if (typeof paintQueueNextRow === "function") paintQueueNextRow();', 2],
];
const E = [
  ['function decorateQueue() {\n    Array.prototype.forEach',
   'function decorateQueue() {\n    paintQueueNextRow();\n    Array.prototype.forEach'],
  ['function decorateQueue() {',
   '/* Round 12910 (queue lane, UI): the queue list showed which row is playing and nothing about which row is next. The strip\n' +
   '   and the countdown bar both name the next row; the list did not, so a person reading the queue could not see where\n' +
   '   playback goes. This paints the mark from upnextPeek() - the one authority the bar and the strip already read, and the\n' +
   '   shuffle bag when Shuffle is on - so the list cannot disagree with them. An inset accent rather than a border, so the\n' +
   '   row does not reflow by three pixels when the mark arrives, and a background transition, so the mark moves legibly\n' +
   '   instead of snapping between rows. */\n' +
   '  (function () {\n' +
   '    if (document.getElementById("qNextStyle")) return;\n' +
   '    var st = document.createElement("style"); st.id = "qNextStyle";\n' +
   '    st.textContent = ".lib-item.q-next{box-shadow:inset 3px 0 0 var(--teal);background:color-mix(in srgb, var(--teal) 8%, transparent);transition:background-color .18s ease, box-shadow .18s ease}"\n' +
   '      + ".lib-item.q-next .q-next-pill{flex:none;margin-left:6px;padding:1px 7px;border-radius:999px;font-size:0.625rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--teal);border:1px solid color-mix(in srgb, var(--teal) 45%, transparent);background:color-mix(in srgb, var(--teal) 12%, transparent)}"\n' +
   '      + "html.calm-motion .lib-item.q-next,html.low-fx .lib-item.q-next{transition:none}";\n' +
   '    document.head.appendChild(st);\n' +
   '  })();\n' +
   '  function paintQueueNextRow() {\n' +
   '    if (typeof queueList === "undefined" || !queueList) return;\n' +
   '    var at = (typeof upnextPeek === "function") ? upnextPeek() : -2;\n' +
   '    /* Round 12910: Stop after this track means nothing plays next, so nothing is marked - the same rule the strip takes. */\n' +
   '    if (typeof stopAfter !== "undefined" && stopAfter) at = -2;\n' +
   '    if (queueModes.shuffle && Array.isArray(shuffleBag) && shuffleBag.length) at = shuffleBag[shuffleBag.length - 1];\n' +
   '    Array.prototype.forEach.call(queueList.children, function (li, idx) {\n' +
   '      if (!li || !li.classList) return;\n' +
   '      var on = idx === at;\n' +
   '      li.classList.toggle("q-next", on);\n' +
   '      var pill = li.querySelector ? li.querySelector(".q-next-pill") : null;\n' +
   '      if (on && !pill) { pill = document.createElement("span"); pill.className = "q-next-pill"; pill.textContent = T("Next"); li.appendChild(pill); }\n' +
   '      else if (!on && pill) pill.remove();\n' +
   '    });\n' +
   '  }\n' +
   'function decorateQueue() {'],
];

if (s.indexOf('function paintQueueNextRow()') >= 0) {
  console.log('prep: the queue already marks the row that plays next');
} else {
  for (const [o, n, want] of E_ALL) {
    const c = s.split(o).length - 1;
    if (c !== (want || 1)) throw new Error('a shared edit site was found ' + c + ' times, expected ' + (want || 1) + ': ' + o.slice(0, 60));
    s = s.split(o).join(n);
  }
  for (const [o, n] of E) {
    const c = s.split(o).length - 1;
    if (c !== 1) throw new Error('an edit site was found ' + c + ' times, expected 1: ' + o.slice(0, 70));
    s = s.replace(o, n);
  }
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the queue marks the row upnextPeek() names, with an accent, a tint and a Next pill');
}

// The release this round cuts: package 36.2.0, tag v36.2 (the rollover main set on 2026-11-25 - minor runs 0-9, then the
// major goes up). The tag must match package.json exactly and a published version is immutable, so the number is written
// here, in the landing, and re-read at cut time rather than assumed.
{
  const wantVersion = '36.2.0';
  for (const rel of ['package.json', 'package-lock.json']) {
    const fp = cwd + '/' + rel;
    let t = fs.readFileSync(fp, 'utf8');
    const hits = t.split('"version": "36.1.0"').length - 1;
    if (hits === 0) { console.log('prep: ' + rel + ' already carries the release version'); continue; }
    t = t.split('"version": "36.1.0"').join('"version": "' + wantVersion + '"');
    fs.writeFileSync(fp, t);
    console.log('prep: ' + rel + ' version -> ' + wantVersion + ' (' + hits + ' place(s))');
  }
}

const NOTE_TITLE = '## Round 12910 - the queue marks the row that plays next';
const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'The queue list marks the row that is PLAYING (an inset teal accent and a 12% tint) and said nothing at all about the row\n' +
'that is NEXT: measured on the tip with three rows and the first playing, the playing row read box-shadow\n' +
'rgb(58, 138, 119) 3px inset and color(srgb .227 .541 .467 / .12), and the next row read box-shadow none and\n' +
'rgba(0, 0, 0, 0) - identical to the row after it. The strip and the countdown bar both name the next row; the list did not.\n\n' +
'The mark is painted from `upnextPeek()`, the one authority the bar and the strip already read, and from the shuffle bag\n' +
'when Shuffle is on - so the list cannot disagree with the two surfaces that already name the next row. That is the same\n' +
'rule rounds 12747 and 12773 settled: one pointer, three surfaces.\n\n' +
'What a person gets: the queue answers "where does playback go?" in the list itself, without reading the strip, and the\n' +
'mark moves with playback rather than with the list order.\n\n' +
'Two deliberate choices. The accent is an inset box-shadow, not a border, so the row does not reflow by three pixels when\n' +
'the mark arrives and leaves; and the background and shadow transition over 180 ms, so the mark is legible as a state\n' +
'change rather than a snap, and it is off under calm-motion and low-fx like every other transition in this app.\n\n' +
'With Shuffle on and no bag drawn there is no next row in list order, so nothing is marked - the strip takes the same\n' +
'position, and a mark there would be a guess.\n\n' +
'Guard: `tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs`. It prints the computed styles as its reading\n' +
'and asserts the mark is on the next row only, that it is visible as an accent and not only a class, that it transitions,\n' +
'that Next moves it, and that Shuffle with no bag marks nothing. Red on the base on the first assertion.\n';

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
  'package.json',
  'package-lock.json',
  newBundle,
  'scripts/bundles.manifest',
  'docs/lane-notes.md',
  'docs/lane-notes/queue.md',
  'scripts/prep-12910.cjs',
  'scripts/land-12910.sh',
  'tests/round12910-the-queue-marks-the-row-that-plays-next.browser.cjs',
  'scripts/patch-12910.py',
];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-12910.py'; }).concat([oldBundle]);
execSync('python3 scripts/mkpatch.py scripts/patch-12910.py ' + JSON.stringify(base) + ' ' +
  moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-12910.py');
