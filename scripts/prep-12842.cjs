// Round 12842 (worker 14): the update check on a slow line speaks for a check that is still running, and throws its answer
// away when it arrives.
//
// Measured on the real page with the browser's own throttling at 10 s latency and 400 kbps (the document is 1,106,730 bytes,
// about 22 s on that line): the chip disables and says "Checking for an update..."; at 4 s the document fetch starts; at 21 s
// the twenty-second fallback fires and says "The update is still downloading - it will finish on its own. Check again in a
// minute." - a download that was never started, for an update that was never found - and hands the chip back. Pressed again at
// 26 s, it starts a SECOND full document fetch (two copies of 1.1 MB on a 400 kbps line, about 44 s of the person's data), and
// the first check's real answer is thrown away when it arrives, because the fallback already marked that check settled.
//
// The repair: the twenty-second timer must not speak for a check that is still running. While the document fetch is in flight
// the chip stays disabled and keeps "Checking for an update...", and the fetch's own answer - the sentence it always had - is
// what the person finally sees. The worker-download sentence stays for the case it was written for: an update that was found
// and is still installing.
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

const A_OLD = 'var found = false, settled = false;';
const A_NEW = 'var found = false, settled = false, docPending = false;';

const B_OLD = 'fetch("/index.html?check=" + Date.now(), { cache: "no-store", credentials: "same-origin" }).then(function (r) {';
const B_NEW = 'docPending = true;\n          fetch("/index.html?check=" + Date.now(), { cache: "no-store", credentials: "same-origin" }).then(function (r) {';

const C_OLD = '}).then(function (text) {\n            var m = /<script\\b[^>]*\\ssrc\\s*=\\s*["\']([^"\']*app-1\\.[^"\']+\\.js)["\']/i.exec(text || "");';
const C_NEW = '}).then(function (text) {\n            docPending = false;\n            var m = /<script\\b[^>]*\\ssrc\\s*=\\s*["\']([^"\']*app-1\\.[^"\']+\\.js)["\']/i.exec(text || "");';

const D_OLD = 'fin(T("You have the latest version."));\n          }, function () { fin(T("Could not check. Try again.")); });';
const D_NEW = 'fin(T("You have the latest version."));\n          }, function () { docPending = false; fin(T("Could not check. Try again.")); });';

const E_OLD = 'setTimeout(function () { if (!settled) fin(T("The update is still downloading - it will finish on its own. Check again in a minute.")); }, 20000);';
const E_NEW = 'setTimeout(function () { if (!settled && !docPending) fin(T("The update is still downloading - it will finish on its own. Check again in a minute.")); }, 20000);';

const NOTE = '        // Round 12842 (worker 14): the twenty-second fallback used to speak for a check whose document fetch was\n' +
'        // still in flight - it said an update was downloading when none had been found, handed the chip back, so a second\n' +
'        // press started a second full download, and marked the check settled, so the first answer was thrown away when it\n' +
'        // arrived. While the fetch is in flight the chip now stays disabled and keeps its own "Checking" sentence.\n';

if (s.indexOf('docPending') >= 0 && s.indexOf('!settled && !docPending') >= 0) {
  console.log('prep: the fallback already stays quiet while the document fetch is in flight');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('the check\'s state line was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('the document fetch was not found exactly once');
  if (s.split(C_OLD).length - 1 !== 1) throw new Error('the fetch\'s answer handler was not found exactly once');
  if (s.split(D_OLD).length - 1 !== 1) throw new Error('the fetch\'s failure handler was not found exactly once');
  if (s.split(E_OLD).length - 1 !== 1) throw new Error('the twenty-second fallback was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW).replace(D_OLD, D_NEW).replace(E_OLD, E_NEW);
  s = s.replace(B_NEW, NOTE + B_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the fallback stays quiet while the document fetch is in flight, and the fetch answers for itself');
}

// The rename relink does, done here (the same four steps prep-12610.cjs uses): rename to the content hash, point index.html at
// the new name, record it in scripts/bundles.manifest, and leave the old name gone.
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

// The picture the round is decided by: the chip still saying it is checking, on a line too slow to have answered yet.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/slow-check-still-working.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-slow-check-says-it-is-still-checking.png';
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
// A hash pair AUTHORISES the removal; only a delete line performs it. Round 12610 shipped the pair without this and left the
// old bundle tracked on main, which blocked every other lane's relink until the desk swept it.
console.log('delete ' + oldBundle);
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
