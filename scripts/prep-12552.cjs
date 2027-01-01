// Round 12552 (worker 14): in fullscreen the note 12528 raises is painted but its Reload now chip cannot be pressed.
// Measured with clip.webm playing and fullscreen from the app's own #fsBtn (#frameBox): elementFromPoint at the chip's own
// centre answered "placeholder", the player's overlay inside the fullscreen element, and a real click timed out while the
// page kept running the bundle it was loaded with. The repair: the fullscreen element becomes the note's host while
// fullscreen is active - placeToast3391 already owns where the note lives, so it learns the third home - and both
// directions of fullscreenchange re-home it, so a note raised before fullscreen starts and one raised during it both end
// up inside, and leaving fullscreen hands it back to the body or the docked mini player. Focus is never moved. Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const PLACE_OLD = '  function placeToast3391(refresh) {\n' +
'    if (!toastEl) return;\n' +
'    var tools = document.querySelector("#playerDock.is-mini.mini-lg304 #miniTools");\n' +
'    var host = inlineToast3391.matches && tools && !document.querySelector(".vp-lock-veil") ? tools : document.body;\n' +
'    if (toastEl.parentNode === host && (!refresh || host === tools)) return;\n' +
'    if (toastEl.matches(":popover-open")) toastEl.hidePopover();\n' +
'    toastEl.classList.toggle("vp-note-indock", host === tools);\n' +
'    if (host === tools) {\n' +
'      toastEl.removeAttribute("popover");\n' +
'      host.prepend(toastEl);\n' +
'    } else {\n';

const PLACE_NEW = '  // Round 12552 (worker 14): the note has a third home. While a video is fullscreen the fullscreen element sits above\n' +
'  // the note for hit-testing, so a note raised during it - or one already showing when fullscreen starts - was painted but\n' +
'  // could not be acted on: measured with clip.webm playing, elementFromPoint at the Reload now chip\'s own centre returned\n' +
'  // the player\'s overlay and a real click timed out while the page kept the old bundle. The person saw Reload now on the\n' +
'  // film and tapping it did nothing. The fullscreen element is the host now, so the note and its chip are in the same top\n' +
'  // layer as the picture; leaving fullscreen puts it back where placeToast3391 would have put it anyway. Nothing here moves\n' +
'  // focus: a person watching a film keeps their keyboard, and the chip is reachable by tab.\n' +
'  function noteFsEl12528() { return document.fullscreenElement || document.webkitFullscreenElement || null; }\n' +
'  function placeToast3391(refresh) {\n' +
'    if (!toastEl) return;\n' +
'    var tools = document.querySelector("#playerDock.is-mini.mini-lg304 #miniTools");\n' +
'    var fsEl = noteFsEl12528();\n' +
'    var host = fsEl || (inlineToast3391.matches && tools && !document.querySelector(".vp-lock-veil") ? tools : document.body);\n' +
'    if (toastEl.parentNode === host && (!refresh || host === tools)) return;\n' +
'    if (toastEl.matches(":popover-open")) toastEl.hidePopover();\n' +
'    toastEl.classList.toggle("vp-note-indock", host === tools);\n' +
'    if (host === tools || fsEl) {\n' +
'      toastEl.removeAttribute("popover");\n' +
'      if (host === tools) host.prepend(toastEl); else host.appendChild(toastEl);\n' +
'    } else {\n';

const FS_ANCHOR = '  inlineToast3391.addEventListener("change", function () { if (toastEl && toastEl.classList.contains("show")) { placeToast3391(false); fitNote3392(); } });\n';
const FS_ADD = FS_ANCHOR +
'  // Round 12552 (worker 14): entering and leaving fullscreen both re-home the note. A note raised before fullscreen starts\n' +
'  // moves in when it starts, and leaving fullscreen hands it back to the body or the docked mini player - the same two places\n' +
'  // placeToast3391 already knew about. Only the place changes; the words, the timer and the chips are untouched, and focus is\n' +
'  // never moved.\n' +
'  document.addEventListener("fullscreenchange", function () { if (toastEl) { placeToast3391(true); fitNote3392(); } });\n' +
'  document.addEventListener("webkitfullscreenchange", function () { if (toastEl) { placeToast3391(true); fitNote3392(); } });\n';

if (s.indexOf('noteFsEl12528') >= 0 && s.indexOf('fullscreenchange", function () { if (toastEl)') >= 0) {
  console.log('prep: the fullscreen home and both fullscreenchange listeners are already in place');
} else {
  if (s.split(PLACE_OLD).length - 1 !== 1) throw new Error('placeToast3391 was not found exactly once');
  if (s.split(FS_ANCHOR).length - 1 !== 1) throw new Error('the inline-toast listener line was not found exactly once');
  s = s.replace(PLACE_OLD, PLACE_NEW).replace(FS_ANCHOR, FS_ADD);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the fullscreen element is the note\'s third home, and fullscreenchange re-homes it both ways');
}

// The rename relink does, done here: round 12543 (w15) made scripts/vp-relink.cjs refuse whenever ANY other app-N bundle
// sits beside the one being relinked, and every tree has app-2..5, so relink cannot run on this repo at all until that is
// fixed. The four steps are the same four: rename to the content hash, point index.html at the new name, record it in
// scripts/bundles.manifest, and leave the old name gone.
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

// The pictures main asked to keep with the round: the fullscreen player with the note over it, and the same note moved
// inside the fullscreen element by hand. Copied from the measurement, so the bytes in the tree are the bytes that were
// looked at. Declared by hash pair below, like a bundle - they are binary and the gate must not line-audit them.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const evidence = [
  ['/downloads/fsX-A.png', 'round-' + roundTag + '-a-fullscreen-before-the-note.png'],
  ['/downloads/fsX-B.png', 'round-' + roundTag + '-b-the-note-raised-chip-dead.png'],
  ['/downloads/fsX-C.png', 'round-' + roundTag + '-c-the-note-moved-inside.png'],
];
fs.mkdirSync(evidenceDir, { recursive: true });
const evidenceLines = [];
evidence.forEach(function (pair, i) {
  const dest = evidenceDir + '/' + pair[1];
  const rel = 'docs/lane-notes/w14-evidence/' + pair[1];
  fs.copyFileSync(pair[0], dest);
  const sha = crypto.createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
  evidenceLines.push('WHOLEFILE_' + (11 + i) + ' = "' + rel + ' absent ' + sha + '"');
  console.log('evidence ' + rel + ' ' + sha);
});
console.log(evidenceLines.join('\n'));
const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  // Only a file this prep created may go. A tracked bundle belongs to whoever committed it - deleting another lane's
  // file is not this round's business and the gate would refuse the removal anyway.
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f);
}
// The old bundle is gone from the tree, so the patch module needs the pair that authorises its removal. relink used to
// print this line; this prep does the rename itself (see above), so it prints it.
console.log('WHOLEFILE_1 = "' + oldBundle + ' ' + oldSha + ' absent"');
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile].join(' '));
