// Round 12970 (worker 14): the offline copy is ready only when it is ready.
//
// Measured on the landed tree with the probe kept outside the tree, /downloads/probe-ready-lie.cjs: a fresh page's check says "Offline copy
// ready: 11/11 app files saved."; delete the very bundle the page is running from the worker's cache (vp-shell-v16) and the same check says
// "Offline copy ready: 10/10" - the total shrinks with the missing file, so the fraction can never show it - and with the site unreachable
// the page does not start at all (__vpMainOk325 never true, "Cannot read properties of undefined (reading 'valid')", "window.vpTrAdd is not
// a function"). The check enumerates the cache instead of reading the page, so the thing being checked was the thing doing the checking.
//
// The repair: sw.js status() reads the cached page, takes the script names it carries (appScriptPaths, the parser install and repair already
// use) and checks each of them by name, so a missing bundle makes the answer incomplete. Cached scripts the page no longer names still count,
// and a name is never counted twice. The incomplete sentence stops being a fraction to interpret: "10 of 11 app files saved - use Repair
// offline app", rebuilt from the app's own words in all three languages.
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

// 1. The worker: the page names the script it runs, so the page is what the check reads.
let sw = fs.readFileSync(cwd + '/sw.js', 'utf8');
if (sw.indexOf('namedShellScripts') >= 0) {
  console.log('prep: the worker already checks the script the page names');
} else {
  const OLD_SHELL_LOOP = '    for (var path of SHELL) {\n      var r = await cache.match(path);\n      files.push({path:path, saved:!!(r && r.ok)});\n    }\n';
  if (sw.split(OLD_SHELL_LOOP).length - 1 !== 1) throw new Error('the status shell loop was not found exactly once');
  const NEW_SHELL_LOOP = OLD_SHELL_LOOP +
    '    // Round 12970 (worker 14): the page names the script it runs, and the loop below only counts app scripts the cache still\n' +
    '    // holds - so a bundle the browser evicted was not listed at all, the total shrank with it, and the check answered "Offline copy\n' +
    '    // ready" for a page that could not start. Measured: with app-1 dropped from the cache the chip said 10/10 ready and the app then\n' +
    '    // failed to boot with the site unreachable. The named script is checked by name here, so a missing one makes the answer\n' +
    '    // incomplete, and its name is not counted a second time by the cache walk below.\n' +
    '    var namedShellScripts = [];\n' +
    '    var homeDoc = await cache.match("/");\n' +
    '    if (homeDoc && homeDoc.ok) {\n' +
    '      namedShellScripts = appScriptPaths(await homeDoc.clone().text());\n' +
    '      for (var namedPath of namedShellScripts) {\n' +
    '        var namedCopy = await cache.match(namedPath);\n' +
    '        files.push({path:namedPath, saved:!!(namedCopy && namedCopy.ok)});\n' +
    '      }\n' +
    '    }\n';
  sw = sw.replace(OLD_SHELL_LOOP, NEW_SHELL_LOOP);
  const OLD_KEY = '      if ((!APP_SCRIPT.test(name) && !LANG_PACK.test(name)) || SHELL.indexOf(name) >= 0) continue;\n';
  if (sw.split(OLD_KEY).length - 1 !== 1) throw new Error('the status cache walk was not found exactly once');
  const NEW_KEY = OLD_KEY +
    '      if (namedShellScripts.indexOf(name) >= 0) continue; // the page named it, and it was counted above\n';
  sw = sw.replace(OLD_KEY, NEW_KEY);
  fs.writeFileSync(cwd + '/sw.js', sw);
  execSync('node --check ' + JSON.stringify(cwd + '/sw.js'), { stdio: 'inherit' });
  console.log('prep: the worker checks the script the page names, once');
}

// 2. The sentence: the count in words and the control in one breath, in all three languages, from the app's own words.
const currentBundle = bundleName();
const file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');
const OLD_EN = 'Offline copy incomplete: {n}/{total} files saved. Connect and tap Repair offline app.';
const NEW_EN = 'Offline copy incomplete: {n} of {total} app files saved - use Repair offline app.';
const OLD_HI = 'ऑफ़लाइन कॉपी अधूरी: {n}/{total} फ़ाइलें सेव हैं. इंटरनेट जोड़ें और ऑफ़लाइन ऐप ठीक करें दबाएं.';
const NEW_HI = 'ऑफ़लाइन कॉपी अधूरी: {total} में से {n} फ़ाइलें सेव - ऑफ़लाइन ऐप ठीक करें दबाएं.';
const OLD_GU = 'ઑફલાઇન નકલ અધૂરી: {n}/{total} ફાઇલો સેવ છે. ઇન્ટરનેટ જોડો અને ઑફલાઇન ઍપ સુધારો દબાવો.';
const NEW_GU = 'ઑફલાઇન નકલ અધૂરી: {total} માંથી {n} ફાઇલો સેવ - ઑફલાઇન ઍપ સુધારો દબાવો.';
if (s.indexOf(NEW_EN) >= 0) {
  console.log('prep: the incomplete sentence already reads as a count with the control');
} else {
  for (const [t, n] of [[OLD_EN, 'english'], [OLD_HI, 'hindi'], [OLD_GU, 'gujarati']]) {
    if (s.split(t).length - 1 < 1) throw new Error('the ' + n + ' incomplete sentence was not found');
  }
  s = s.split(OLD_EN).join(NEW_EN).split(OLD_HI).join(NEW_HI).split(OLD_GU).join(NEW_GU);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the incomplete sentence names the count and the control in one breath, in three languages');
}

// 3. The rename relink does, done here (the same four steps prep-12870.cjs uses).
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

// The picture the round is decided by: the check saying the copy is incomplete, with the count and the control.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/offline-incomplete-after.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-offline-copy-is-ready-only-when-it-is.png';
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
console.log('files ' + ['index.html', newBundle, 'sw.js', 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
