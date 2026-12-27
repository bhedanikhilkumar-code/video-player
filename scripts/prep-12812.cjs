// Round 12812 (worker 14): the note offers the same press again without saying why it did not work.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-second-press.cjs: a new build is deployed
// and the note comes up with Reload now; the site becomes unreachable while the browser stays online (no banner - that keys
// off navigator.onLine, which is still true). Press 1, press 2, press 3: each one brings the page back on the same bundle and
// the same sentence and the same chip come back. The session record is read once and cleared at each boot, so the app cannot
// tell a first press from a third, and it never says why the reload did not deliver the build - while the note is only back
// because the reload could not fetch it. The settings chip in the same state answers "Could not check. Try again."
//
// The repair, main's settlement: the sentence is not false, so the first raise keeps it. The read-back path - the press that
// came back on the same bundle - says the app's own sentence for the state instead: "Could not reach the server.", through the
// app's own translation, with the chip still offered. A third press becomes a retry with the reason on screen. No new phrase
// anywhere: the sentence is already in the app's message table with its Hindi and Gujarati.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const file = cwd + '/index.html';
let s = fs.readFileSync(file, 'utf8');

const A_OLD = '    function tellNewer12528() {';
const A_NEW = '    function tellNewer12528(msg12528) {';

const B_OLD = '      window.toast(T0("A new version is ready - reload the page to use it."), 20000);';
const B_NEW = '      // Round 12812 (worker 14): the first raise keeps the app\'s sentence. The read-back below passes its own, so a\n' +
'      // press that came back on the same bundle says why it did not work instead of offering the same press again.\n' +
'      window.toast(T0(msg12528 || "A new version is ready - reload the page to use it."), 20000);';

const C_OLD = '      setTimeout(function () { tellNewer12528(); }, 1200);';
const C_NEW = '      setTimeout(function () { tellNewer12528("Could not reach the server."); }, 1200);';

if (s.indexOf('tellNewer12528("Could not reach the server.")') >= 0 && s.indexOf('function tellNewer12528(msg12528)') >= 0) {
  console.log('prep: the note already names why the reload did not work');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('tellNewer12528 was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('the note\'s sentence was not found exactly once');
  if (s.split(C_OLD).length - 1 !== 1) throw new Error('the read-back\'s raise was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW);
  fs.writeFileSync(file, s);
  console.log('prep: the read-back says the app\'s own "Could not reach the server.", the first raise keeps the update sentence');
}

// index.html only - no bundle changes, so nothing is renamed and index.html is not part of the shell list.
const named = (fs.readFileSync(file, 'utf8').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!named) throw new Error('index.html names no app-1 bundle');
console.log('bundle unchanged ' + named);

// The picture the round is decided by: the note after the press, naming why the reload did not work.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/second-press-reason.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-note-names-why-the-reload-did-not-work.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');
console.log('base ' + base);

const roundFile = require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : 'pending';
console.log('files index.html docs/lane-notes/w14.md scripts/patch-' + roundId + '.py scripts/prep-' + roundId + '.cjs tests/round' + roundId + '-the-note-names-why-the-reload-did-not-work.browser.cjs ' + rel);
