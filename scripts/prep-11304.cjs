// Round 11304 (worker 14): the shell cache keeps the scripts the document names and nothing else. sw.js's own comment
// says a bundle the document no longer mentions is "cleared along with the old cache" on activate - but activate only
// sweeps caches whose name is not CACHE, and CACHE is a hand-written constant, so a deploy under the same name left the
// old bundle in the shell for good. Pruned on the navigation that saves the new document. Idempotent.
const fs = require('fs');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const file = cwd + '/sw.js';
let s = fs.readFileSync(file, 'utf8');

const OLD_A = '    var validApp = false;\n    if (navigation && appPath && res.ok && /text\\/html/i.test(res.headers.get("content-type") || "")) {\n      try { validApp = appScriptPaths(await res.clone().text()).length > 0; } catch (ignore) {}\n    }\n    if (res.ok && (!navigation || validApp)) {\n      var copy = res.clone();\n      e.waitUntil(caches.open(CACHE).then(function(c) { return c.put(key, copy); }).catch(function() {}));\n    }\n';
const NEW_A = '    var validApp = false, namedScripts = [];\n    if (navigation && appPath && res.ok && /text\\/html/i.test(res.headers.get("content-type") || "")) {\n      try { namedScripts = appScriptPaths(await res.clone().text()); validApp = namedScripts.length > 0; } catch (ignore) {}\n    }\n    if (res.ok && (!navigation || validApp)) {\n      var copy = res.clone();\n      e.waitUntil(caches.open(CACHE).then(async function(c) {\n        await c.put(key, copy);\n        // Round 11304 (worker 14): the shell keeps the scripts this document names and nothing else. A deploy that\n        // ships a new app-1 bundle under the same CACHE name used to leave the old one here for good, because only a\n        // CACHE bump ever cleared it - so every deploy added its bundle to the device\'s storage.\n        if (navigation && appPath && namedScripts.length) {\n          var held = await c.keys();\n          for (var h of held) {\n            var p = new URL(h.url).pathname;\n            if (APP_SCRIPT.test(p) && namedScripts.indexOf(p) < 0) await c.delete(h);\n          }\n        }\n      }).catch(function() {}));\n    }\n';

if (s.indexOf('namedScripts') >= 0) {
  console.log('prep: the shell already prunes the scripts it does not name');
} else {
  if (s.split(OLD_A).length - 1 !== 1) throw new Error('the navigation cache block was not found exactly once');
  s = s.replace(OLD_A, NEW_A);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the shell prunes the scripts the document does not name');
}

const files = ['sw.js', 'docs/lane-notes/w14.md', 'scripts/patch-11304.py', 'scripts/prep-11304.cjs',
  'tests/round11304-the-shell-keeps-only-the-scripts-it-names.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11304.py ' + base + ' ' + ['sw.js', 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-11304.py');
