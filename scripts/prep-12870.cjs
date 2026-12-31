// Round 12870 (worker 14): the page's own update check has no timeout, so one stalled request holds it busy for the life of
// the page.
//
// Measured on the real page with the probe kept outside the tree, /downloads/probe-auto-check-stalled.cjs: the document request
// is accepted and never answered; the first return to the tab puts it on the wire and holds it; a new build is deployed; eleven
// seconds later a second return to the tab produces no new request at all and no note. The code says why - `busy = true` is
// cleared only in a trailing `.then(function () { busy = false; })`, which never runs if the fetch never settles - so a person
// whose signal stalls at the wrong moment is never told about a new build again for the rest of that visit, and nothing on
// screen says why. The control proves the instrument: on a working line the same two returns produce one request and the note.
//
// The repair shares the number the chip already uses: one constant for how long a check waits before it gives up, used by both
// paths, because two numbers drift and the drift is invisible until somebody changes one of them. Nobody is waiting on the
// automatic check, so it is not given a longer one - and it stays silent when it gives up, because nobody asked it to run. That
// silence is a decision, and the test guards it.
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

const A_OLD = 'var abortTimer = setTimeout(function () { try { abortCheck.abort(); } catch (e) {} }, 60000);';
const A_NEW = 'var CHECK_ABORT_MS12528 = 60000; window.__vpCheckAbortMs12528 = CHECK_ABORT_MS12528;\n' +
'      var abortTimer = setTimeout(function () { try { abortCheck.abort(); } catch (e) {} }, CHECK_ABORT_MS12528);';

const B_OLD = 'last = now; busy = true;\n      fetch("/index.html?check=" + now, { cache: "no-store", credentials: "same-origin" }).then(function (r) {';
const B_NEW = 'last = now; busy = true;\n' +
'      // Round 12870 (worker 14): this fetch had no timeout, so a request that is accepted and never answered left busy true\n' +
'      // for the life of the page - the check never ran again and a person never heard about a new build for the rest of the\n' +
'      // visit, with nothing on screen to say why. It ends its own request on the same sixty seconds the chip uses, from the one\n' +
'      // constant above, and stays silent when it gives up: nobody asked this check to run.\n' +
'      var autoAbort12528 = new AbortController();\n' +
'      var autoTimer12528 = setTimeout(function () { try { autoAbort12528.abort(); } catch (e) {} }, window.__vpCheckAbortMs12528 || 60000);\n' +
'      fetch("/index.html?check=" + now, { cache: "no-store", credentials: "same-origin", signal: autoAbort12528.signal }).then(function (r) {';

const C_OLD = '      }, function () {}).then(function () { busy = false; });';
const C_NEW = '      }, function () {}).then(function () { clearTimeout(autoTimer12528); busy = false; });';

if (s.indexOf('autoAbort12528') >= 0 && s.indexOf('__vpCheckAbortMs12528') >= 0) {
  console.log('prep: the automatic check already ends its own request on the shared constant');
} else {
  if (s.split(A_OLD).length - 1 !== 1) throw new Error('the chip\'s abort timer was not found exactly once');
  if (s.split(B_OLD).length - 1 !== 1) throw new Error('the automatic check\'s fetch was not found exactly once');
  if (s.split(C_OLD).length - 1 !== 1) throw new Error('the automatic check\'s busy release was not found exactly once');
  s = s.replace(A_OLD, A_NEW).replace(B_OLD, B_NEW).replace(C_OLD, C_NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the automatic check ends its own request on the chip\'s constant and releases busy; both paths share one number');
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
const shot = '/downloads/auto-check-stalled.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-pages-own-check-tries-again.png';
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
