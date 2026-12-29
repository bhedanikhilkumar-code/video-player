// Round 10508 (worker 14): the shelf's count line totalled the copies in megabytes with one decimal, so twenty clips of
// about 6 KB read "Offline files: 20 · 0.0 MB of 250 MB" - the same rounding round 10506 fixed in the clear-all ask, in
// a line that stays on the page. The size now comes from the app's own formatter (__vpSize9485) and the three templates
// carry the unit it chose. Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
// The old bundle comes from the BASE, not the working copy: a re-run on an already-relinked tree would otherwise name the
// new bundle as the one being replaced, and the patch module would declare the wrong file.
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
let file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const OLD_SIZE = ".replace('{size}',(rows.reduce(function(n,x){return n+x.size;},0)/1048576).toFixed(1))";
const NEW_SIZE = ".replace('{size}',(typeof window.__vpSize9485===\"function\")?window.__vpSize9485(rows.reduce(function(n,x){return n+x.size;},0)):((rows.reduce(function(n,x){return n+x.size;},0)/1048576).toFixed(1)+\" MB\"))";
const OLD_EN = '"Offline files: {n} \u00b7 {size} MB of 250 MB"';
const NEW_EN = '"Offline files: {n} \u00b7 {size} of 250 MB"';
const OLD_HI = '{n} \u00b7 250 MB \u092e\u0947\u0902 \u0938\u0947 {size} MB';
const NEW_HI = '{n} \u00b7 250 MB \u092e\u0947\u0902 \u0938\u0947 {size}';
const OLD_GU = '{n} \u00b7 250 MB \u0aae\u0abe\u0a82\u0aa5\u0ac0 {size} MB';
const NEW_GU = '{n} \u00b7 250 MB \u0aae\u0abe\u0a82\u0aa5\u0ac0 {size}';

if (s.indexOf(NEW_SIZE) >= 0) {
  console.log('prep: the count line already uses the app formatter');
} else {
  if (s.split(OLD_SIZE).length - 1 !== 1) throw new Error('the count-line size site was not found exactly once');
  if (s.split(OLD_EN).length - 1 !== 2) throw new Error('the English count template was not the key and the call site (2)');
  if (s.split(OLD_HI).length - 1 !== 1) throw new Error('the Hindi count template was not found exactly once');
  if (s.split(OLD_GU).length - 1 !== 1) throw new Error('the Gujarati count template was not found exactly once');
  s = s.replace(OLD_SIZE, NEW_SIZE).split(OLD_EN).join(NEW_EN).split(OLD_HI).join(NEW_HI).split(OLD_GU).join(NEW_GU);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the shelf count now names a real size in KB or MB');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-10508.py', 'scripts/prep-10508.cjs',
  'tests/round10508-the-shelf-count-names-a-real-size-and-twenty-is-the-limit.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-10508.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-10508.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-10508.py');
