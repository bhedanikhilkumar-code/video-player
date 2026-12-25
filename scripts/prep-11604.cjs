// Round 11604 (worker 14): an update that did not touch the worker is still an update. The chip answered from
// reg.update() and "updatefound" alone, and the browser only reports an update when /sw.js itself changed. A build that
// replaces the app script leaves sw.js byte for byte the same - every build in this repo does, because the worker names
// no hashes - so after four seconds the chip told the person "You have the latest version." while the site was already
// serving a newer build. The document is what changes with a build: ask the network for it, uncached and outside the
// worker, and compare the script it names with the script this page is running. Idempotent.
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

const ANCHOR = '        reg.update().then(function () {\n' +
'          setTimeout(function () { if (!found) fin(T("You have the latest version.")); }, 4000);\n';
const ADDED = '        // Round 11604 (worker 14): a build that replaces the app script leaves sw.js byte for byte the same, so\n' +
'        // the browser reports no new worker and the fallback below answered "You have the latest version." for a page\n' +
'        // the site was already replacing. The document is the thing a build changes: ask the network for it, uncached\n' +
'        // and outside the worker (index.html is not part of the shell list), and compare the script it names with the\n' +
'        // script this page is running. No new words: every answer here is a sentence the chip already had.\n' +
'        function uNewer11604(fin) {\n' +
'          var running = "";\n' +
'          try { var el = document.querySelector(\'script[src*="app-1."]\'); running = el ? (el.getAttribute("src") || "") : ""; } catch (e) {}\n' +
'          fetch("/index.html?check=" + Date.now(), { cache: "no-store", credentials: "same-origin" }).then(function (r) {\n' +
'            return r.ok ? r.text() : "";\n' +
'          }).then(function (text) {\n' +
'            var m = /<script\\b[^>]*\\ssrc\\s*=\\s*["\']([^"\']*app-1\\.[^"\']+\\.js)["\']/i.exec(text || "");\n' +
'            var served = m ? m[1].replace(/^\\.\\//, "") : "";\n' +
'            if (!served) { fin(T("Could not check. Try again.")); return; }\n' +
'            if (served.replace(/^\\//, "") !== running.replace(/^\\//, "")) { fin(T("A new version is ready - reload the page to use it.")); return; }\n' +
'            fin(T("You have the latest version."));\n' +
'          }, function () { fin(T("Could not check. Try again.")); });\n' +
'        }\n' +
'        reg.update().then(function () {\n' +
'          setTimeout(function () { if (!found) uNewer11604(fin); }, 4000);\n';

if (s.indexOf('uNewer11604') >= 0) {
  console.log('prep: the check already compares the document the site serves');
} else {
  if (s.split(ANCHOR).length - 1 !== 1) throw new Error('the four-second fallback was not found exactly once');
  s = s.replace(ANCHOR, ADDED);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the check compares the document the site serves before it says "latest version"');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

// land.py needs the round's file list from the prep it runs, the same shape the earlier rounds printed.
const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile].join(' '));
