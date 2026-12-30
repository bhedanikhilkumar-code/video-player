// Round 10509 (worker 14): the bundle restore's review line totalled the bundle in megabytes with one decimal, so a
// bundle of small clips read "Bundle verified: 3 files, 0.0 MB" - the same rounding rounds 10506 and 10508 fixed, on the
// sentence a person reads before agreeing to put files back on a device. The size now comes from the app's own
// formatter (__vpSize9485) and the three templates carry the unit it chose. Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
// The old bundle comes from the BASE, not the working copy, so a re-run on an already-relinked tree still declares the
// file being replaced.
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');

const currentBundle = bundleName();
let file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const OLD_SIZE = '{n:draft.length,size:(total/1048576).toFixed(1)}';
const NEW_SIZE = '{n:draft.length,size:(typeof window.__vpSize9485==="function")?window.__vpSize9485(total):((total/1048576).toFixed(1)+" MB")}';
const OLD_EN = 'Bundle verified: {n} files, {size} MB. Review below, then restore when ready.';
const NEW_EN = 'Bundle verified: {n} files, {size}. Review below, then restore when ready.';
const OLD_HI = '{n} \u092b\u093c\u093e\u0907\u0932\u0947\u0902, {size} MB.';
const NEW_HI = '{n} \u092b\u093c\u093e\u0907\u0932\u0947\u0902, {size}.';
const OLD_GU = '{n} \u0aab\u0abe\u0a87\u0ab2\u0acb, {size} MB.';
const NEW_GU = '{n} \u0aab\u0abe\u0a87\u0ab2\u0acb, {size}.';

if (s.indexOf(NEW_SIZE) >= 0) {
  console.log('prep: the review line already uses the app formatter');
} else {
  if (s.split(OLD_SIZE).length - 1 !== 1) throw new Error('the review-line size site was not found exactly once');
  if (s.split(OLD_EN).length - 1 !== 2) throw new Error('the English review sentence was not the key and the call site (2)');
  if (s.split(OLD_HI).length - 1 !== 1) throw new Error('the Hindi review sentence was not found exactly once');
  if (s.split(OLD_GU).length - 1 !== 1) throw new Error('the Gujarati review sentence was not found exactly once');
  s = s.replace(OLD_SIZE, NEW_SIZE).split(OLD_EN).join(NEW_EN).split(OLD_HI).join(NEW_HI).split(OLD_GU).join(NEW_GU);
  // Round 11234 adds a singular review sentence. If it is already in the tree, the unit has to leave that one too, or a
  // one-file bundle would keep saying "1 file, 0.0 MB" while three files say "3 files, 6.0 KB". Order-independent.
  s = s.split('Bundle verified: {n} file, {size} MB. Review below, then restore when ready.').join('Bundle verified: {n} file, {size}. Review below, then restore when ready.')
       .split('{n} \u092b\u093c\u093e\u0907\u0932, {size} MB.').join('{n} \u092b\u093c\u093e\u0907\u0932, {size}.')
       .split('{n} \u0aab\u0abe\u0a87\u0ab2, {size} MB.').join('{n} \u0aab\u0abe\u0a87\u0ab2, {size}.');
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the bundle review now names a real size in KB or MB');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-10509.py', 'scripts/prep-10509.cjs',
  'tests/round10509-a-restored-bundle-names-a-real-size.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-10509.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-10509.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-10509.py');
