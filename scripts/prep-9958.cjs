// Round 9958 (worker 14): the prepared cap drops the OLDEST prepared pictures, decided by the record's order rather
// than by Cache.keys(), which is whatever order the store happens to hold. Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8' }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const sha = (p) => { try { return crypto.createHash('sha256').update(fs.readFileSync(cwd + '/' + p)).digest('hex'); } catch (e) { return null; } };

const oldBundle = bundleName();
const oldSha = sha(oldBundle);
let file = cwd + '/' + oldBundle;
let s = fs.readFileSync(file, 'utf8');

const OLD_TRIM = 'var keys = await cache.keys(); preparedTrimmed342 = Math.max(0, keys.length-400); for (var j=0; j<preparedTrimmed342; j++) await cache.delete(keys[j]);\n        try { var rec342 = JSON.parse(localStorage.getItem("vp-pics-prepared.v1") || "[]"); if (!Array.isArray(rec342)) rec342 = []; source.slice(0,100).forEach(function (x342) { var at342 = rec342.indexOf(x342.id); if (at342 >= 0) rec342.splice(at342, 1); rec342.push(x342.id); }); while (rec342.length > 200) rec342.shift(); localStorage.setItem("vp-pics-prepared.v1", JSON.stringify(rec342)); } catch (e342) {}';
const NEW_TRIM = 'try { var rec342 = JSON.parse(localStorage.getItem("vp-pics-prepared.v1") || "[]"); if (!Array.isArray(rec342)) rec342 = []; source.slice(0,100).forEach(function (x342) { var at342 = rec342.indexOf(x342.id); if (at342 >= 0) rec342.splice(at342, 1); rec342.push(x342.id); }); preparedTrimmed342 = 0; while (rec342.length > 200) { var gone342 = rec342.shift(); for (var gi342 = 0; gi342 < 2; gi342++) { if (await cache.delete("https://i.ytimg.com/vi/" + gone342 + "/" + (gi342 ? "default.jpg" : "mqdefault.jpg"))) preparedTrimmed342++; } } localStorage.setItem("vp-pics-prepared.v1", JSON.stringify(rec342)); } catch (e342) {}';

if (s.indexOf(NEW_TRIM) >= 0) {
  console.log('prep: the trim already follows the record');
} else {
  if (s.split(OLD_TRIM).length - 1 !== 1) throw new Error('the trim site was not found exactly once');
  s = s.replace(OLD_TRIM, NEW_TRIM);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the trim now drops the ids the record drops');
}

run('node scripts/vp-relink.cjs ' + oldBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-9958.py', 'scripts/prep-9958.cjs',
  'tests/round9958-the-prepared-cap-drops-the-oldest.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-9958.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md'].join(' '), { cwd, stdio: 'inherit' });
// The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE - a BASEFILE entry for a
// path that is also deleted sends the gate into a line-by-line check of an 11 MB file it is removing.
if (!oldSha) throw new Error('no base hash for the old bundle ' + oldBundle);
fs.appendFileSync(cwd + '/scripts/patch-9958.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-9958.py');
