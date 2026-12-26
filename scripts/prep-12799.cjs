// Round 12799 (worker 14): the note promises a reload while the page knows it is offline.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-offline-note.cjs: a new build is deployed while the page is online and the
// note comes up with Reload now. The connection drops - the banner comes up and says the true thing - and the note stays up
// beside it, still offering Reload now. The press is answered by the saved shell: the page comes back on the same bundle and
// the note and its chip come back with it (round 12657's read-back). Pressed twice, twice the same. The settings chip in the
// same state answers "You are offline - the check needs internet." - the app has the words and the note's path never asks.
//
// The repair, main's settlement: while the page knows it is offline the note is not raised at all (the banner already owns
// that space with the true sentence, and a note saying "reload the page to use it" with nothing to press reads unfinished),
// the return-to-tab re-raise stays quiet so the ten-minute floor cannot re-offer a reload that cannot work, and the online
// event raises the note so the person hears it at the moment it becomes actionable. No new sentence anywhere: the note keeps
// the app's own words and chip, and nothing is fetched on any of the three paths.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const file = cwd + '/index.html';
let s = fs.readFileSync(file, 'utf8');

const A_OLD = '      if (!window.toast) return false;\n' +
'      updateToastShown = true;\n' +
'      noteShownAt12528 = Date.now();\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);';

const A_NEW = '      if (!window.toast) return false;\n' +
'      updateToastShown = true;\n' +
'      // Round 12799 (worker 14): while the page knows it is offline the note is not raised - the reload it offers cannot\n' +
'      // fetch the build, and the banner is already saying the true thing. The fact is kept (updateToastShown) so the online\n' +
'      // event can raise the note the moment the press would work; the floor starts when the note is actually shown.\n' +
'      if (navigator.onLine === false) return false;\n' +
'      noteShownAt12528 = Date.now();\n' +
'      window.toast(T0("A new version is ready - reload the page to use it."), 20000);';

const B_OLD = '      if (document.hidden || !updateToastShown) return;\n' +
'      var t = document.getElementById("vpToast");\n' +
'      if (t && t.classList.contains("show")) return;\n' +
'      if (Date.now() - noteShownAt12528 < 600000) return;\n' +
'      tellNewer12528();\n' +
'    });';

const B_NEW = '      if (document.hidden || !updateToastShown) return;\n' +
'      // Round 12799 (worker 14): offline, a re-raise would re-offer a press that cannot fetch anything.\n' +
'      if (navigator.onLine === false) return;\n' +
'      var t = document.getElementById("vpToast");\n' +
'      if (t && t.classList.contains("show")) return;\n' +
'      if (Date.now() - noteShownAt12528 < 600000) return;\n' +
'      tellNewer12528();\n' +
'    });\n' +
'    // Round 12799 (worker 14): the connection coming back is the moment the press starts working, so the note is raised\n' +
'    // then - the one path that can reach a person who was offline when the build arrived. It goes through the same ten\n' +
'    // minutes, so a connection that flaps cannot raise it on every flap; a note that was never shown has no floor to clear\n' +
'    // and goes up straight away. Nothing is fetched here either: the fact is the one the check already proved.\n' +
'    window.addEventListener("online", function () {\n' +
'      if (!updateToastShown) return;\n' +
'      var t = document.getElementById("vpToast");\n' +
'      if (t && t.classList.contains("show")) return;\n' +
'      if (noteShownAt12528 && Date.now() - noteShownAt12528 < 600000) return;\n' +
'      tellNewer12528();\n' +
'    });';

if (s.indexOf('window.addEventListener("online"') >= 0 && s.indexOf('if (navigator.onLine === false) return false;') >= 0) {
  console.log('prep: the note already waits for the connection');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('the raise in tellNewer12528 was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('the return-to-tab listener was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW);
  fs.writeFileSync(file, s);
  console.log('prep: the note waits for the connection - not raised offline, the re-raise quiet offline, raised on the online event');
}

// index.html only - no bundle changes, so nothing is renamed and index.html is not part of the shell list.
const named = (fs.readFileSync(file, 'utf8').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!named) throw new Error('index.html names no app-1 bundle');
console.log('bundle unchanged ' + named);

// The picture the round is decided by: the note back on the page only once the connection is back.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/offline-note-returns.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-note-waits-for-the-connection.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');
console.log('base ' + base);

const roundFile = require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : 'pending';
console.log('files index.html docs/lane-notes/w14.md scripts/patch-' + roundId + '.py scripts/prep-' + roundId + '.cjs tests/round' + roundId + '-the-note-waits-for-the-connection.browser.cjs ' + rel);
