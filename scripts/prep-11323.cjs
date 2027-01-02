// Round 11323 (worker 14): a language pack used on the first visit is saved for offline. The pack arrives as a script
// the page injects at boot, and on a first visit the worker is not controlling the page yet, so that request never
// reaches the worker's cache branch - the pack is used and thrown away. When the worker takes control the page asks for
// the pack again, which the worker serves and saves. Idempotent.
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

const ANCHOR = '      Object.assign(TR_MSG, window.__vpLangPacks[lang]);\n      cb(true);\n';
const ADDED = '      Object.assign(TR_MSG, window.__vpLangPacks[lang]);\n' +
'      // Round 11323 (worker 14): a pack that arrived before the worker controlled this page was never saved, so a\n' +
'      // language used on the first visit was the one that stopped working with the network down. Ask for it again\n' +
'      // through the worker once it controls the page; the worker\'s own branch saves what it serves.\n' +
'      (function warm11323() {\n' +
'        if (!navigator.serviceWorker) return;\n' +
'        function ask11323() { try { fetch(src).catch(function () {}); } catch (e) {} }\n' +
'        if (navigator.serviceWorker.controller) ask11323();\n' +
'        else navigator.serviceWorker.addEventListener("controllerchange", ask11323, { once: true });\n' +
'      })();\n' +
'      cb(true);\n';

if (s.indexOf('warm11323') >= 0) {
  console.log('prep: the pack is already asked for again through the worker');
} else {
  if (s.split(ANCHOR).length - 1 !== 1) throw new Error('the pack onload was not found exactly once');
  s = s.replace(ANCHOR, ADDED);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: a pack used on the first visit is asked for again through the worker');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11323.py', 'scripts/prep-11323.cjs',
  'tests/round11323-a-language-pack-used-once-works-offline.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11323.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11323.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11323.py');
