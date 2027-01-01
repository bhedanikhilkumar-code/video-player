// Round 9956 (worker 14): classify the store 9954 added, then print the prep contract land.py wants.
//   vp-pics-prepared.v1 is the list of videos the card prepared; the pictures are cache storage and are not in a
//   backup, so the record is carried (it is cleared by the reset, and round 8269's rule is that a cleared store must
//   ride the backup) and named on the storage card. Idempotent: a second run on a prepared tree changes nothing.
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
if (s.indexOf('"vp-pics-prepared.v1":') >= 0) {
  console.log('prep: the bundle already classifies the store');
} else {
  const a = ' "vp-plwat306.v1": /^[01]$/ };';
  if (s.split(a).length - 1 !== 1) throw new Error('VP_RAW_KEYS tail not found once');
  s = s.replace(a, ' "vp-plwat306.v1": /^[01]$/, "vp-pics-prepared.v1": /^\\[("[a-zA-Z0-9_-]{11}",)*"[a-zA-Z0-9_-]{11}"\\]$/, "vp-tour.v1": /^[01]$/ };');
  const b = '"vp-library.v1": "Library (lists and history)",';
  if (s.split(b).length - 1 !== 1) throw new Error('NAMES head not found once');
  s = s.replace(b, b + ' "vp-pics-prepared.v1": "Prepared pictures",');
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: classified vp-pics-prepared.v1');
}

run('node scripts/vp-relink.cjs ' + oldBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-9956.py', 'scripts/prep-9956.cjs', 'scripts/land-9956.sh'];
execSync('python3 scripts/mkpatch.py scripts/patch-9956.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', oldBundle].join(' '), { cwd, stdio: 'inherit' });

console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-9956.py');
