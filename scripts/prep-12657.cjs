// Round 12657 (worker 14): the note's Reload now, pressed while the site cannot be reached, brings the page back on the
// old bundle and says nothing about it.
//
// Measured on the real page: a deploy names a new bundle, the note appears, the server is closed to model a person on a
// train, the chip is pressed, and the saved shell answers the reload - the page boots on the bundle it was already
// running, with no note, no chip, and nothing to say the update it was promised did not arrive. The next check that could
// notice is up to thirty minutes away, and never if the tab is closed.
//
// The repair is main's: the press records the state in sessionStorage and the next boot reads it back. No fetch on the
// reload path - a fetch to a site that cannot be reached is the thing that already failed. Same bundle as the record means
// the reload did not deliver the new build, so the same note and the same chip come back, because the promise is still
// true: the new version is ready, the page just has not got it yet. One shot - the record is read once and cleared, and a
// second press writes a new one.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const file = cwd + '/index.html';
let s = fs.readFileSync(file, 'utf8');

const CHIP_OLD = '      rb.addEventListener("click", function () { location.reload(); });';
const CHIP_NEW = '      // Round 12657 (worker 14): the press records which bundle this page is running before it reloads. A reload\n' +
'      // that the saved shell answers comes back on the same bundle, and the next boot compares the record with what it\n' +
'      // got - so a person who pressed Reload now while the site was unreachable is told again instead of being left on the\n' +
'      // old build with nothing said. The record is one shot: it is read once and cleared.\n' +
'      rb.addEventListener("click", function () {\n' +
'        try { sessionStorage.setItem("vp-update-reload.v1", JSON.stringify({ bundle: running12528(), at: Date.now() })); } catch (e) {}\n' +
'        location.reload();\n' +
'      });';

const TELL_OLD = '    window.__vpUpdateTell12528 = tellNewer12528;';
const TELL_NEW = '    window.__vpUpdateTell12528 = tellNewer12528;\n' +
'    // Round 12657 (worker 14): the read-back for the press above. Which bundle this page is running is the whole test:\n' +
'    // the same one the record names means the reload did not deliver the new build, so the note and its chip come back.\n' +
'    // Nothing is fetched here - the reload already happened, and asking an unreachable site again would fail the same way.\n' +
'    function running12528() {\n' +
'      var el = document.querySelector(\'script[src*="app-1."]\');\n' +
'      return el ? (el.getAttribute("src") || "") : "";\n' +
'    }\n' +
'    window.addEventListener("load", function () {\n' +
'      var raw = null;\n' +
'      try { raw = sessionStorage.getItem("vp-update-reload.v1"); if (raw) sessionStorage.removeItem("vp-update-reload.v1"); } catch (e) { raw = null; }\n' +
'      if (!raw) return;\n' +
'      var rec = null;\n' +
'      try { rec = JSON.parse(raw); } catch (e) { rec = null; }\n' +
'      if (!rec || typeof rec.bundle !== "string" || !rec.bundle) return;\n' +
'      if (rec.bundle !== running12528()) return;\n' +
'      setTimeout(function () { tellNewer12528(); }, 1200);\n' +
'    });';

if (s.indexOf('vp-update-reload.v1') >= 0 && s.indexOf('function running12528()') >= 0) {
  console.log('prep: the press record and its read-back are already in place');
} else {
  if (s.split(CHIP_OLD).length - 1 !== 1) throw new Error('the Reload now chip handler was not found exactly once');
  if (s.split(TELL_OLD).length - 1 !== 1) throw new Error('the tell assignment was not found exactly once');
  s = s.replace(CHIP_OLD, CHIP_NEW).replace(TELL_OLD, TELL_NEW);
  fs.writeFileSync(file, s);
  console.log('prep: the press records the bundle it was running, and the next boot compares and tells again');
}

// index.html only - no bundle changes, so nothing is renamed and index.html is not part of the shell list.
const named = (fs.readFileSync(file, 'utf8').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!named) throw new Error('index.html names no app-1 bundle');
console.log('bundle unchanged ' + named);

// The picture the round is decided by: the page after the reload, back on the old bundle, with the note and its chip.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/reload-note-back.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-note-comes-back.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');
console.log('base ' + base);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
