// Round 13997 (queue lane): a control that vanishes silently is a lie, and a control that does nothing is the other one.
// Three fixes, one round: the empty subtitle row, the quality card on a local file, the speaker row where the browser has no
// per-tab output. Idempotent; targets asserted in the bundle that carries them.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const HERE = '/downloads/w12/vanish';
const root = path.resolve(process.argv[2] || '.');
const B1 = /app-1\.[0-9a-f]{10}\.js/, B3 = /app-3\.[0-9a-f]{10}\.js/;
const namedIn = (text, re, what) => { const m = text.match(re); if (!m) throw new Error('index.html names no ' + what); return m[0]; };
const html = () => fs.readFileSync(path.join(root, 'index.html'), 'utf8');

fs.copyFileSync(__filename, path.join(root, 'scripts', 'prep-13997.cjs'));
fs.copyFileSync(path.join(HERE, 'guard.test.cjs'), path.join(root, 'tests', 'round13997-a-control-that-vanishes-says-why.browser.cjs'));

const headHtml = execFileSync('git', ['show', 'HEAD:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const before1 = namedIn(headHtml, B1, 'app-1 bundle');
const before3 = namedIn(headHtml, B3, 'app-3 bundle');
const tree1 = namedIn(html(), B1, 'app-1 bundle');
const tree3 = namedIn(html(), B3, 'app-3 bundle');

// ---- index.html: the line beside the quality card
let h = html();
if (h.indexOf('id="qlLocalNote"') < 0) {
  const anchor = '        <div class="ctl-card wide" id="ctl-quality">';
  if (h.indexOf(anchor) < 0) throw new Error('the quality card was not found in index.html');
  h = h.replace(anchor, '        <p class="hint" id="qlLocalNote" role="status" hidden>Quality choices are only for YouTube videos.</p>\n' + anchor);
  fs.writeFileSync(path.join(root, 'index.html'), h);
  console.log('prep: the quality card has a line beside it');
}

// ---- app-3: the empty subtitle row, and the quality card on a local file
const p3 = path.join(root, tree3);
let s3 = fs.readFileSync(p3, 'utf8');
const MARK3 = 'function subNone13997() {';
if (s3.indexOf(MARK3) >= 0) {
  console.log('prep: app-3 already says why the subtitle row is empty');
} else {
  const OLD_EMPTY = '    if (!subNote443) { subMsg.textContent = ""; return; }';
  const ANCHOR3 = '  function setSubNote443(kind, name, extra) {';
  if (s3.indexOf(OLD_EMPTY) < 0) throw new Error('app-3 does not carry the empty branch of paintSubNote443 this round edits');
  if (s3.indexOf(ANCHOR3) < 0) throw new Error('app-3 does not carry setSubNote443');
  const FN3 =
'  // Round 13997: a local file with no subtitle tracks hid the Subtitles toggle and left this row empty, so the row said\n' +
'  // nothing at all - the person looked for a control that was not there and the app was silent about it. The row now says\n' +
'  // why, and names the button that fixes it (the subtitle file button sits in the same row).\n' +
'  function subNone13997() {\n' +
'    if (!vid || !vid.currentSrc || !/^(blob:|file:)/.test(vid.currentSrc)) return "";\n' +
'    if ((vid.textTracks ? vid.textTracks.length : 0) || subTrack || subUrl) return "";\n' +
'    return T("This file has no subtitles. Load a subtitle file with the button below.");\n' +
'  }\n' +
'  // Round 13997: the quality card stayed on screen for a local file, where none of its choices can do anything - the other\n' +
'  // half of the same lie. It steps aside for the file and its line takes its place; a YouTube video brings it back.\n' +
'  function paintLocalCards13997() {\n' +
'    var local = !!(vid && vid.currentSrc && /^(blob:|file:)/.test(vid.currentSrc));\n' +
'    var card = document.getElementById("ctl-quality"), note = document.getElementById("qlLocalNote");\n' +
'    if (card) card.hidden = local;\n' +
'    if (note) note.hidden = !local;\n' +
'    paintSubNote443();\n' +
'  }\n' +
'  vid.addEventListener("loadedmetadata", paintLocalCards13997);\n' +
'  vid.addEventListener("emptied", paintLocalCards13997);\n' +
ANCHOR3;
  s3 = s3.replace(OLD_EMPTY, '    if (!subNote443) { subMsg.textContent = subNone13997(); return; }').replace(ANCHOR3, FN3);
  fs.writeFileSync(p3, s3);
  execFileSync('node', ['--check', p3], { cwd: root, stdio: 'inherit' });
  console.log('prep: app-3 says why the subtitle row is empty and steps the quality card aside');
}

// ---- app-1: the speaker row where the browser has no per-tab output
const p1 = path.join(root, tree1);
let s1 = fs.readFileSync(p1, 'utf8');
const MARK1 = '// Round 13997: this browser cannot move';
if (s1.indexOf(MARK1) >= 0) {
  console.log('prep: app-1 already says why the speaker row is empty');
} else {
  const OLD_RET = '    if (!AC276 || typeof AC276.prototype.setSinkId !== "function" || !navigator.mediaDevices) return;';
  if (s1.indexOf(OLD_RET) < 0) throw new Error('app-1 does not carry the speaker capability check this round edits');
  const NEW_RET =
'    // Round 13997: this browser cannot move a tab\'s sound, so the chip was hidden and the hint with it - the control simply\n' +
'    // vanished. The row says why instead, in the same place the hint already speaks.\n' +
'    if (!AC276 || typeof AC276.prototype.setSinkId !== "function" || !navigator.mediaDevices) {\n' +
'      if (hint) { hint.hidden = false; hint.textContent = T("This browser cannot send this tab\'s sound to another speaker. Chrome and Edge can."); }\n' +
'      return;\n' +
'    }';
  s1 = s1.replace(OLD_RET, NEW_RET);
  fs.writeFileSync(p1, s1);
  execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });
  console.log('prep: app-1 says why the speaker row is empty');
}

// ---- dictionary rows (app-1)
{
  const DICT_ANCHOR = '   "Choose the speaker": ["स्पीकर चुनें", "સ્પીકર પસંદ કરો"],\n';
  if (s1.indexOf(DICT_ANCHOR) < 0) throw new Error('app-1 does not carry the speaker dictionary row this round anchors on');
  if (s1.indexOf('"This file has no subtitles. Load a subtitle file with the button below."') < 0) {
    const ROWS =
'   "This file has no subtitles. Load a subtitle file with the button below.": ["इस फ़ाइल में सबटाइटल नहीं हैं. नीचे के बटन से सबटाइटल फ़ाइल लोड करें.", "આ ફાઇલમાં સબટાઇટલ નથી. નીચેના બટનથી સબટાઇટલ ફાઇલ લોડ કરો."],\n' +
'   "Quality choices are only for YouTube videos.": ["क्वालिटी के विकल्प सिर्फ़ YouTube वीडियो पर हैं.", "ક્વૉલિટીના વિકલ્પ ફક્ત YouTube વીડિયો પર છે."],\n' +
'   "This browser cannot send this tab\'s sound to another speaker. Chrome and Edge can.": ["यह ब्राउज़र इस टैब की आवाज़ दूसरे स्पीकर पर नहीं भेज सकता. Chrome और Edge भेज सकते हैं.", "આ બ્રાઉઝર આ ટૅબનો અવાજ બીજા સ્પીકર પર મોકલી શકતું નથી. Chrome અને Edge મોકલી શકે છે."],\n';
    s1 = s1.replace(DICT_ANCHOR, DICT_ANCHOR + ROWS);
    fs.writeFileSync(p1, s1);
    execFileSync('node', ['--check', p1], { cwd: root, stdio: 'inherit' });
    console.log('prep: the three lines are in the dictionary');
  }
}

const renamed = {};
for (const [file, treeName, prefix] of [[p1, tree1, 'app-1'], [p3, tree3, 'app-3']]) {
  const want = prefix + '.' + crypto.createHash('sha1').update(fs.readFileSync(file, 'utf8')).digest('hex').slice(0, 10) + '.js';
  renamed[treeName] = want;
  if (want === treeName) { console.log('prep: ' + treeName + ' did not move'); continue; }
  fs.writeFileSync(path.join(root, want), fs.readFileSync(file, 'utf8'));
  fs.unlinkSync(file);
  console.log('prep: renamed ' + treeName + ' -> ' + want);
}
{
  let h2 = html();
  for (const [oldName, newName] of Object.entries(renamed)) {
    if (oldName === newName) continue;
    if (h2.indexOf('"' + oldName + '"') < 0) throw new Error('index.html does not point at ' + oldName);
    h2 = h2.replace('"' + oldName + '"', '"' + newName + '"');
  }
  fs.writeFileSync(path.join(root, 'index.html'), h2);
  const manPath = path.join(root, 'scripts', 'bundles.manifest');
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    if (renamed[parts[0]]) return renamed[parts[0]] + ' ' + renamed[parts[0]].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
}
for (const f of fs.readdirSync(root)) {
  if (!/^app-[1-5]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (html().indexOf('"' + f + '"') >= 0) continue;
  const tracked = execFileSync('git', ['ls-files', '--', f], { cwd: root, encoding: 'utf8' }).trim();
  if (!tracked) { fs.unlinkSync(path.join(root, f)); console.log('prep: swept the stray bundle ' + f); }
}

const NOTE_TITLE = '## Round 13997 - a control that vanishes says why, and one that cannot work steps aside';
{
  const notePath = path.join(root, 'docs', 'lane-notes', 'empty-states.md');
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_TITLE) < 0) {
    const NOTE = '\n' + NOTE_TITLE + '\n\n' +
'Three controls on the local player were lying in two different ways. Measured with a real one-audio-track mp4 loaded\n' +
'(#lpVideo.currentSrc a blob, readyState 4, zero text tracks):\n\n' +
'- The subtitles toggle (#lpSubOff, #subOff314) hid itself because the file has no subtitle tracks, and the row that should\n' +
'  explain it (#lpSubMsg) was visible and empty. The row now says the file has no subtitles and names the button that loads\n' +
'  one.\n' +
'- The quality card (#ctl-quality) stayed on screen for a local file, where none of its choices can do anything. It steps\n' +
'  aside for a local file and a line takes its place; a YouTube video brings it back.\n' +
'- The speaker chip (#lpSinkBtn) and its hint both stayed hidden where the browser has no per-tab output API, so the control\n' +
'  simply vanished. The hint now says why.\n\n' +
'Each is asserted in both directions: the line shows when its reason applies and is absent when it does not, and the\n' +
'quality card is hidden exactly while a local file is loaded.\n\n' +
'Guard: `tests/round13997-a-control-that-vanishes-says-why.browser.cjs`.\n';
    fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + NOTE);
    console.log('prep: appended the round\'s section to docs/lane-notes/empty-states.md');
  }
  const idx = path.join(root, 'docs', 'lane-notes.md');
  let t = fs.readFileSync(idx, 'utf8');
  const sections = (fs.readFileSync(notePath, 'utf8').match(/^## /gm) || []).length;
  const m = t.match(/\| \[empty-states\.md\]\(lane-notes\/empty-states\.md\) \| (\d+) \|/);
  if (!m) throw new Error('the empty-states row was not found in the lane-notes index');
  if (Number(m[1]) !== sections) { t = t.replace(m[0], '| [empty-states.md](lane-notes/empty-states.md) | ' + sections + ' |'); fs.writeFileSync(idx, t); console.log('prep: the empty-states row now says ' + sections); }
  let t2 = fs.readFileSync(idx, 'utf8');
  const rows = t2.match(/^\| \[[^\]]+\]\(lane-notes\/[^)]+\) \| (\d+) \|/gm) || [];
  const sum = rows.reduce(function (a, r) { return a + Number(/(\d+) \|$/.exec(r)[1]); }, 0);
  const tm = t2.match(/The rows above sum to (\d+) sections/);
  if (!tm) throw new Error('the lane-notes index carries no total sentence');
  if (Number(tm[1]) !== sum) { t2 = t2.replace(tm[0], 'The rows above sum to ' + sum + ' sections'); fs.writeFileSync(idx, t2); console.log('prep: the index total now says ' + sum); }
}

{
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const basePkg = JSON.parse(execFileSync('git', ['show', 'HEAD:package.json'], { cwd: root, encoding: 'utf8' }));
  const step = (v) => { const p = v.split('.').map(Number); return p[1] + 1 > 9 ? (p[0] + 1) + '.0.0' : p[0] + '.' + (p[1] + 1) + '.0'; };
  const already = pkg.version !== basePkg.version && pkg.version === step(basePkg.version);
  if (!already) {
    const bumped = step(basePkg.version);
    fs.writeFileSync(pkgPath, fs.readFileSync(pkgPath, 'utf8').replace('"version": "' + pkg.version + '"', '"version": "' + bumped + '"'));
    console.log('prep: package.json version ' + pkg.version + ' -> ' + bumped);
  }
}

const new1 = namedIn(html(), B1, 'app-1 bundle'), new3 = namedIn(html(), B3, 'app-3 bundle');
const FILES = ['index.html', new1, new3, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
  'docs/lane-notes.md', 'docs/lane-notes/empty-states.md', 'scripts/prep-13997.cjs',
  'tests/round13997-a-control-that-vanishes-says-why.browser.cjs'];
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
execFileSync('python3', ['scripts/mkpatch.py', 'scripts/patch-13997.py', head].concat(FILES).concat([before1, before3]), { cwd: root, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + head);
console.log('files ' + FILES.join(' '));
console.log('delete ' + before1 + ' ' + before3);
console.log('patch scripts/patch-13997.py');
