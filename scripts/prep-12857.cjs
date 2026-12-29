// Round 12857 (worker 14): a check whose request is accepted and never answered leaves a dead control for as long as the page
// is open.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-stalled-check.cjs: the document request is
// accepted by the server and never answered. At 1 s the chip is disabled and says "Checking for an update..."; at 5 s the
// request is on the wire; at 20, 40, 60 and 90 seconds the chip is still disabled, still saying the same thing, and the request
// is still open at the server. Chrome gave up on nothing in a minute and a half. The other failure, the connection reset under
// the same request, answers "Could not check. Try again." in 5 seconds - so a failure the browser can see is already spoken for,
// and the case with no sentence is the one where nothing fails at all.
//
// The repair: the check ends its own request at sixty seconds. Sixty sits between the five seconds a visible failure already
// answers in and the twenty-seven seconds a slow-but-working fetch answered in on the measured line (round 12842, 10 s latency
// and 400 kbps), so it cannot cut a working fetch on any line the app has been measured on, and it turns an indefinite wait into
// a minute. The abort is what answers - the fetch's own failure sentence, the app's existing words - so nothing new is said and
// nothing new is claimed. The wait does not get shorter; it gets finite.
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

const A_OLD = 'uBtn.disabled = true; if (uMsg) uMsg.textContent = T("Checking for an update...");';
const A_NEW = 'uBtn.disabled = true; if (uMsg) uMsg.textContent = T("Checking for an update...");\n' +
'      // Round 12857 (worker 14): a request that is accepted and never answered used to leave this chip disabled and saying it\n' +
'      // was checking for as long as the page was open - Chrome gives up on nothing in a minute and a half. The check now ends its\n' +
'      // own request at sixty seconds from the press: between the five seconds a visible failure answers in and the twenty-seven a\n' +
'      // slow-but-working fetch answered in on the measured line (round 12842), so it cannot cut a fetch that would have finished.\n' +
'      // The abort is what answers, through the failure handler the check already had, so nothing new is said. The wait does not\n' +
'      // get shorter; it gets finite.\n' +
'      var abortCheck = new AbortController();\n' +
'      var abortTimer = setTimeout(function () { try { abortCheck.abort(); } catch (e) {} }, 60000);';

const B_OLD = 'function uDone(t) { uBtn.disabled = false; if (uMsg) uMsg.textContent = t; }';
const B_NEW = 'function uDone(t) { clearTimeout(abortTimer); uBtn.disabled = false; if (uMsg) uMsg.textContent = t; }';

const C_OLD = 'fetch("/index.html?check=" + Date.now(), { cache: "no-store", credentials: "same-origin" }).then(function (r) {';
const C_NEW = 'fetch("/index.html?check=" + Date.now(), { cache: "no-store", credentials: "same-origin", signal: abortCheck.signal }).then(function (r) {';

if (s.indexOf('abortCheck.abort()') >= 0 && s.indexOf('signal: abortCheck.signal') >= 0) {
  console.log('prep: the check already ends its own request at sixty seconds');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('the chip\'s disable line was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('uDone was not found exactly once');
  if (s.split(C_OLD).length - 1 !== 1) throw new Error('the document fetch was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the check aborts its own request sixty seconds after the press and answers through the failure handler');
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
const shot = '/downloads/abort-check-answered.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-check-ends-its-own-request.png';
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
