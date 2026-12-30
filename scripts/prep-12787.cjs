// Round 12787 (worker 14): the note that a new build is ready is raised once per page load and then forgotten.
//
// Measured on the real page: the note appears with its Reload now chip, its own twenty-second timer takes it away, and
// returning to the tab does not bring it back - the page's own check runs on the visible edge, sees the served document
// still names a different bundle, and returns early because it has already told this page once. So a person watching a
// video (the note sits at the bottom, over the picture in fullscreen), or away from the screen, or on a call, is never told
// again until the page reloads on its own, while the app still knows the update is waiting.
//
// The repair keeps the app's sentence, chip and timer and changes only when the note may be raised again: on the way back to
// the tab, if this page has already learned a newer build is ready, the note is not currently showing, and ten minutes have
// passed since it last was. Nothing is fetched - the fact was proved by the check that first raised the note, and the page
// is still running the bundle it was loaded with, so the fact still holds. Ten minutes is the floor: a note that fired on
// every tab switch would be worse than one that says nothing.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const file = cwd + '/index.html';
let s = fs.readFileSync(file, 'utf8');

const A_OLD = '    var pendingUpdate = false, updateToastShown = false;';
const A_NEW = '    var pendingUpdate = false, updateToastShown = false, noteShownAt12528 = 0;';

const B_OLD = '    function tellNewer12528() {\n' +
'      if (updateToastShown) return false;\n' +
'      updateToastShown = true;\n' +
'      if (!window.toast) return false;\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);\n' +
'      var tEl = document.getElementById("vpToast");\n' +
'      if (!tEl) return true;\n' +
'      var rb = document.createElement("button");';

const B_NEW = '    function tellNewer12528() {\n' +
'      // Round 12787 (worker 14): the note used to be raised once per page load and then forgotten - its own timer takes\n' +
'      // it away after twenty seconds and the page\'s check returns early because it has already told this page once, so a\n' +
'      // person watching a video or away from the screen never heard it. It may now be raised again by the return-to-tab\n' +
'      // listener below, on the app\'s own sentence and chip; "showing" is what keeps it from being raised twice over itself.\n' +
'      var showing12528 = document.getElementById("vpToast");\n' +
'      if (showing12528 && showing12528.classList.contains("show")) return false;\n' +
'      if (!window.toast) return false;\n' +
'      updateToastShown = true;\n' +
'      noteShownAt12528 = Date.now();\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);\n' +
'      var tEl = document.getElementById("vpToast");\n' +
'      if (!tEl) return true;\n' +
'      // A re-raise must not leave the previous chip behind it.\n' +
'      Array.prototype.forEach.call(tEl.querySelectorAll("button.vp-offer"), function (b) { if (b.parentNode) b.parentNode.removeChild(b); });\n' +
'      var rb = document.createElement("button");';

const C_OLD = '    window.__vpUpdateTell12528 = tellNewer12528;';
const C_NEW = '    window.__vpUpdateTell12528 = tellNewer12528;\n' +
'    // Round 12787 (worker 14): coming back to the tab says it again, after ten minutes. The fact was proved by the check\n' +
'    // that first raised the note and this page is still running the bundle it was loaded with, so nothing is fetched here\n' +
'    // and nothing new is claimed. The ten minutes is the floor - a note that fired on every tab switch would be a worse app\n' +
'    // than one that says nothing at all.\n' +
'    document.addEventListener("visibilitychange", function () {\n' +
'      if (document.hidden || !updateToastShown) return;\n' +
'      var t = document.getElementById("vpToast");\n' +
'      if (t && t.classList.contains("show")) return;\n' +
'      if (Date.now() - noteShownAt12528 < 600000) return;\n' +
'      tellNewer12528();\n' +
'    });';

if (s.indexOf('noteShownAt12528') >= 0 && s.indexOf('if (Date.now() - noteShownAt12528 < 600000) return;') >= 0) {
  console.log('prep: the note already comes back on the way to the tab, with its ten-minute floor');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('the note\'s state line was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('tellNewer12528 was not found exactly once');
  if (s.split(C_OLD).length - 1 !== 1) throw new Error('the tell assignment was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW);
  fs.writeFileSync(file, s);
  console.log('prep: the note comes back on the way to the tab after ten minutes, with the same sentence and chip');
}

// index.html only - no bundle changes, so nothing is renamed and index.html is not part of the shell list.
const named = (fs.readFileSync(file, 'utf8').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!named) throw new Error('index.html names no app-1 bundle');
console.log('bundle unchanged ' + named);

// The picture the round is decided by: the note back on the page after the person returns.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/note-back.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-note-comes-back.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');
console.log('base ' + base);

const roundFile = require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : 'pending';
console.log('files index.html docs/lane-notes/w14.md scripts/patch-' + roundId + '.py scripts/prep-' + roundId + '.cjs tests/round' + roundId + '-the-note-comes-back-when-the-person-returns.browser.cjs ' + rel);
