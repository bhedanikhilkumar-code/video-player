// Round 13053 (worker 14): a slow repair is not a broken one.
//
// Measured on the landed tree with /downloads/probe-repair-timeout2.cjs and probe-repair-timeout3.cjs, a server delaying each response by
// 9.9 s (under the worker's own 10 s per-fetch timeout, so every fetch succeeds): the card says "Downloading and checking app files...",
// then at 20.4 s "Reload the app to activate the updated offline tools, then try again." - while the worker was fetching the whole time -
// and 20 s later the readiness check says "Offline copy ready: 11/11 app files saved." The repair had finished. The card named a cause it
// never checked, sent the person to reload tools that were active, and stopped listening before it could take the sentence back.
//
// The page's deadline is 20 s from the request, but the worker's own chain is two sequential stages of up to 10 s each - the shell, then
// the scripts the page names - before the writes begin. So a slow connection alone reaches 20 s with nothing wrong.
//
// The repair: the deadline is raised above the worker's worst case, and the sentence for it stops naming a cause. The app has no words
// for "still working, took longer than expected", so this is the case where a new sentence is right - and it promises nothing.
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

const NEW_EN = 'This is taking longer than expected. The app may still finish saving; check the offline copy again in a minute.';
const NEW_HI = 'इसमें ज़्यादा समय लग रहा है. ऐप अभी भी सेव कर सकता है; एक मिनट बाद ऑफ़लाइन कॉपी फिर जाँचें.';
const NEW_GU = 'આમાં વધુ સમય લાગી રહ્યો છે. ઍપ હજી સેવ કરી શકે છે; એક મિનિટ પછી ઑફલાઇન નકલ ફરી તપાસો.';
const OLD_EN = 'Reload the app to activate the updated offline tools, then try again.';

const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');
if (s.indexOf(NEW_EN) >= 0) {
  console.log('prep: the deadline already speaks for itself');
} else {
  const oldCount = s.split(OLD_EN).length - 1;
  if (oldCount !== 3) throw new Error('the reload sentence was found ' + oldCount + ' times, expected 3 (two call sites and the row)');
  s = s.split(OLD_EN).join(NEW_EN);
  const OLD_HI = '"नए ऑफ़लाइन टूल चालू करने के लिए ऐप फिर खोलें, फिर कोशिश करें."';
  const OLD_GU = '"નવાં ઑફલાઇન સાધનો ચાલુ કરવા ઍપ ફરી ખોલો, પછી પ્રયાસ કરો."';
  if (s.split(OLD_HI).length - 1 !== 1) throw new Error('the Hindi row was not found exactly once');
  if (s.split(OLD_GU).length - 1 !== 1) throw new Error('the Gujarati row was not found exactly once');
  s = s.split(OLD_HI).join('"' + NEW_HI + '"').split(OLD_GU).join('"' + NEW_GU + '"');
  const TIMER = 'timer = setTimeout(function() { finish(Error("update")); },20000);';
  if (s.split(TIMER).length - 1 !== 1) throw new Error('the deadline was not found exactly once');
  // 45 s: the worker's chain is the shell (up to 10 s) then the scripts the page names (up to 10 s) before a single write, and the
  // writes come after that. The backstop has to sit above that worst case, or it is a deadline for a healthy repair.
  s = s.replace(TIMER, 'timer = setTimeout(function() { finish(Error("update")); },45000);');
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the deadline is 45 s, above the worker own worst case, and its sentence names no cause');
}

// The rename relink does, done here (the same four steps prep-12870.cjs uses).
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

const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/slow-repair-after.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-a-slow-repair-is-not-a-broken-one.png';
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
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
