// Round 12986 (worker 14): the repair control is where the sentence names it.
//
// Measured on the landed tree with the probe kept outside the tree, /downloads/probe-repair-reach.cjs: on a 390x780 phone the
// readiness answer reads "Offline copy incomplete: 10 of 11 app files saved - use Repair offline app." and the control it names
// is 2541 px below the sentence, inside a <details> that is closed (cardOpen false) - more than three screens away, and not
// visible until the person finds the card and opens it. The sentence tells a person what to do and puts the control out of reach.
//
// The repair: the answer offers the control it names, in the same row, built from the app's own words ("Repair offline app").
// Pressing it opens the repair card, scrolls it into view and starts the repair there, where the file list fills in. It is
// offered only for an incomplete copy: a ready copy gets no repair chip, so the honest case cannot be turned into an offer.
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

// 1. The answer offers the control it names, in the same row.
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');
if (s.indexOf('offlineFixNow342') >= 0) {
  console.log('prep: the answer already offers the repair control it names');
} else {
  const A1 = '    var last = null; // function that repaints the last answer in the current language\n';
  if (s.split(A1).length - 1 !== 1) throw new Error('the check block anchor was not found exactly once');
  const N1 = A1 +
    '    // Round 12986 (worker 14): the answer named a control that lived three screens away, inside a closed card\n' +
    '    // (measured on a 390x780 phone: 2541 px below the sentence, card closed). The sentence says "use Repair offline\n' +
    '    // app", so the control it names is offered in the same row, and pressing it opens the card and starts the repair\n' +
    '    // where the file list fills in. It is offered only for an incomplete copy: a ready copy gets no repair.\n' +
    '    var fixChip = document.createElement("button");\n' +
    '    fixChip.type = "button"; fixChip.className = "chip"; fixChip.id = "offlineFixNow342"; fixChip.hidden = true;\n' +
    '    oMsg.after(fixChip);\n' +
    '    fixChip.addEventListener("click", function () {\n' +
    '      var card = $("offlineRepair342"), go = $("offlineRepairBtn342");\n' +
    '      if (!card || !go) return;\n' +
    '      card.open = true; card.scrollIntoView({ block: "center" }); go.click(); go.focus();\n' +
    '    });\n';
  s = s.replace(A1, N1);

  const A2 = '      oMsg.textContent = T("Checking...");\n';
  if (s.split(A2).length - 1 !== 1) throw new Error('the checking line was not found exactly once');
  s = s.replace(A2, A2 + '      fixChip.hidden = true;\n');

  const A3 = '.replace("{n}", n).replace("{total}", total); };';
  if (s.split(A3).length - 1 !== 1) throw new Error('the answer paint was not found exactly once');
  s = s.replace(A3, '.replace("{n}", n).replace("{total}", total); fixChip.textContent = T("Repair offline app"); fixChip.hidden = n === total; };');

  const A4 = ': "Not saved for offline yet. Open the app once with internet and check again."); }; last();';
  if (s.split(A4).length - 1 !== 1) throw new Error('the failure answer was not found exactly once');
  s = s.replace(A4, ': "Not saved for offline yet. Open the app once with internet and check again."); fixChip.hidden = true; }; last();');

  const A5 = 'last = function () { oMsg.textContent = T("Offline saving is not available here (private window or a page that is not secure)."); }; last(); return; }';
  if (s.split(A5).length - 1 !== 1) throw new Error('the unavailable answer was not found exactly once');
  s = s.replace(A5, 'last = function () { oMsg.textContent = T("Offline saving is not available here (private window or a page that is not secure)."); fixChip.hidden = true; }; last(); return; }');

  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the answer offers the repair control it names, and only for an incomplete copy');
}

// 2. The version that rides with this round's number, into package.json: the release workflow requires the file and the
// tag to match exactly, so a version spent without the bump is a red workflow and a version that cannot be used.
const ver = (process.env.VP_VERSION || '').trim();
let pkgTouched = false;
if (!ver) {
  // The allocator claims a number and no version: --number goes through claim_number(quiet=True), and the version claim
  // lives in the branch that quiet skips. So a lane that takes its number from the allocator is handed none, and this
  // round does not invent one - package.json keeps the version main already carries.
  console.log('prep: no version this round - the allocator hands none out, so package.json is left as main has it');
} else {
  if (!/^v[0-9]+\.[0-9]+$/.test(ver)) throw new Error('VP_VERSION is not a version: ' + JSON.stringify(ver));
  const pkgVersion = ver.slice(1) + '.0';
  const pkgPath = cwd + '/package.json';
  const pkg = fs.readFileSync(pkgPath, 'utf8');
  const curVer = (pkg.match(/"version":\s*"([^"]+)"/) || [])[1];
  if (curVer === pkgVersion) {
    console.log('prep: package.json already carries ' + pkgVersion);
  } else {
    fs.writeFileSync(pkgPath, pkg.replace(/"version":\s*"[^"]+"/, '"version": "' + pkgVersion + '"'));
    pkgTouched = true;
    console.log('prep: package.json ' + curVer + ' -> ' + pkgVersion + ' for ' + ver);
  }
}

// 2. The rename relink does, done here (the same four steps prep-12870.cjs uses).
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

// The picture the round is decided by: the answer with the control it names beside it.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/offline-fix-beside.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-repair-control-is-where-the-sentence-names-it.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');

const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f);
}
console.log('WHOLEFILE_1 = "' + oldBundle + ' ' + oldSha + ' absent"');
console.log('delete ' + oldBundle);
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle].concat(pkgTouched ? ['package.json'] : []).concat(['scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel]).join(' '));
