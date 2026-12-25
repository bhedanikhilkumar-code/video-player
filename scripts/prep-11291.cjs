// Round 11291 (worker 14): the bundle carries the copies the shelf counts. Round 11243 settled that a row without its
// bytes is a row with a health line, not a copy, and the count line counts only usable copies - the bundle export did
// not: it checked the 20-file / 250 MB limits against every row and threw the whole export away if any row's bytes were
// missing, so one evicted row stopped the bundle and the sentence blamed the copies. Idempotent.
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

const OLD = "var metas=await all();if(!metas.length||metas.length>20||metas.reduce(function(n,r){return n+r.size;},0)>bundleLimit437)throw Error('limits');";
const NEW = "var metas=(await all()).filter(function(r){return r.usable437;});if(!metas.length||metas.length>20||metas.reduce(function(n,r){return n+r.size;},0)>bundleLimit437)throw Error('limits');";

if (s.indexOf('(await all()).filter(function(r){return r.usable437;});if(!metas.length') >= 0) {
  console.log('prep: the bundle already carries the usable copies');
} else {
  if (s.split(OLD).length - 1 !== 1) throw new Error('the bundle limit line was not found exactly once');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the bundle carries the copies the shelf counts');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11291.py', 'scripts/prep-11291.cjs',
  'tests/round11291-a-broken-row-does-not-stop-the-bundle.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11291.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11291.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11291.py');
