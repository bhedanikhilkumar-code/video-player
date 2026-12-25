// Round 11285 (worker 14): the shelf row's size column names a real size. The count line above it already does (round
// 10508), through the app's own helper, and round 9485 put that helper there because one card was showing two shapes for
// one kind of number. The row was left on `(row.size/1048576).toFixed(1) + ' MB'`, so a copy under about 50 KB read
// "0.0 MB" while the line above it named the same bytes in KB. Same helper, same fallback as the count line. Idempotent.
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

const OLD = "size.textContent=(row.size/1048576).toFixed(1)+' MB';";
const NEW = 'size.textContent=(typeof window.__vpSize9485==="function")?window.__vpSize9485(row.size):((row.size/1048576).toFixed(1)+" MB");';

if (s.indexOf('__vpSize9485(row.size)') >= 0) {
  console.log('prep: the shelf row already names a real size');
} else {
  if (s.split(OLD).length - 1 !== 1) throw new Error('the row size line was not found exactly once');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the shelf row names a real size through the app helper');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11285.py', 'scripts/prep-11285.cjs',
  'tests/round11285-a-small-offline-copy-names-its-own-size.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11285.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11285.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11285.py');
