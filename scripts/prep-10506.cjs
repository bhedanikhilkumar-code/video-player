// Round 10506 (worker 14): the clear-all ask named a size in megabytes with one decimal, so three 2.8 KB clips read
// "0.0 MB" - the opposite of what a destructive confirm should say. The fix is the app's own size formatter
// (__vpSize9485, the same rule the shelf rows already print), and the sentence carries the unit itself instead of
// hardcoding " MB". Idempotent.
const fs = require('fs');
const crypto = require('crypto');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8' }).trim();
const base = run('git rev-parse HEAD');
const bundleName = () => run("grep -o 'app-1\\.[0-9a-f]*\\.js' index.html | head -1");
const sha = (p) => { try { return crypto.createHash('sha256').update(fs.readFileSync(cwd + '/' + p)).digest('hex'); } catch (e) { return null; } };

// The old bundle comes from the BASE, not the working copy: a re-run on an already-relinked tree would otherwise name the
// new bundle as the one being replaced, and the patch module would declare the wrong file.
const oldBundle = (run('git show HEAD:index.html').match(/app-1\.[0-9a-f]+\.js/) || [])[0];
if (!oldBundle) throw new Error('the base index.html names no bundle');
const oldSha = crypto.createHash('sha256').update(execSync('git show HEAD:' + oldBundle, { cwd, maxBuffer: 1 << 28 })).digest('hex');
const currentBundle = bundleName();
let file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

const OLD_SIZE = 'var n8129=rows.length,mb8129=(rows.reduce(function(a,x){return a+x.size;},0)/1048576).toFixed(1);';
const NEW_SIZE = 'var n8129=rows.length,tot8129=rows.reduce(function(a,x){return a+x.size;},0),sz8129=(typeof window.__vpSize9485==="function")?window.__vpSize9485(tot8129):((tot8129/1048576).toFixed(1)+" MB");';
const OLD_ARG = '{n:n8129,size:mb8129}';
const NEW_ARG = '{n:n8129,size:sz8129}';

if (s.indexOf(NEW_SIZE) >= 0) {
  console.log('prep: the size already comes from the app formatter');
} else {
  if (s.split(OLD_SIZE).length - 1 !== 1) throw new Error('the clear-all size site was not found exactly once');
  if (s.split(OLD_ARG).length - 1 !== 1) throw new Error('the clear-all size argument was not found exactly once');
  if (s.split('({size} MB)').length - 1 !== 8) throw new Error('the "({size} MB)" slots were not the expected 8');
  s = s.replace(OLD_SIZE, NEW_SIZE).replace(OLD_ARG, NEW_ARG).split('({size} MB)').join('({size})');
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the clear-all sentence now names a real size in KB or MB');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-10506.py', 'scripts/prep-10506.cjs',
  'tests/round10506-the-clear-all-sentence-names-a-real-size.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-10506.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md'].join(' '), { cwd, stdio: 'inherit' });
// The old bundle is a rename: declare it WHOLEFILE "<path> <base sha> absent", never BASEFILE - a BASEFILE entry for a
// path that is also deleted sends the gate into a line-by-line check of an 11 MB file it is removing.
if (!oldSha) throw new Error('no base hash for the old bundle ' + oldBundle);
fs.appendFileSync(cwd + '/scripts/patch-10506.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-10506.py');
