// Round 13034 (worker 14): the claimed version is in the file.
//
// Measured on the landed tree: round 13028 claimed v36.5 with its number and left package.json at 36.4.0, because it was built on the
// finding that the allocator's --number path hands out no version - true, and beside the point once the number is claimed by --claim,
// which does hand one out. The release workflow refuses a tag whose package.json does not match it, so v36.5 is a spent version until
// the file carries it.
//
// The prep writes the highest version claimed on origin, not a number of its own: the file and the claim have to agree at the moment of
// landing, and the claim is the record. It is idempotent - a second run finds the file already carrying it.
const fs = require('fs');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const remote = run('git remote get-url origin');
const listed = execSync('git ls-remote ' + JSON.stringify(remote) + " 'refs/versions/*'",
  { cwd, encoding: 'utf8', maxBuffer: 1 << 26, env: Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0' }) }).trim();
const claimed = listed.split('\n').filter(Boolean).map((l) => (l.split('refs/versions/')[1] || '').trim())
  .filter((v) => /^v\d+\.\d+$/.test(v));
if (!claimed.length) throw new Error('no version is claimed on origin, so there is nothing for package.json to carry');
const key = (v) => { const m = /^v(\d+)\.(\d+)$/.exec(v); return [Number(m[1]), Number(m[2])]; };
claimed.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1] - y[1]; });
const highest = claimed[claimed.length - 1];
const want = highest.slice(1) + '.0';

const pkgPath = cwd + '/package.json';
const pkg = fs.readFileSync(pkgPath, 'utf8');
const cur = (pkg.match(/"version":\s*"([^"]+)"/) || [])[1];
if (cur === want) {
  console.log('prep: package.json already carries ' + want + ', the highest claimed version (' + claimed.join(', ') + ')');
} else {
  fs.writeFileSync(pkgPath, pkg.replace(/"version":\s*"[^"]+"/, '"version": "' + want + '"'));
  console.log('prep: package.json ' + cur + ' -> ' + want + ', the highest claimed version (' + claimed.join(', ') + ')');
}

// The picture the round is decided by: the two numbers, side by side.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/claimed-version-after.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-claimed-version-is-in-the-file.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const crypto = require('crypto');
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');

console.log('base ' + base);
console.log('version ' + want);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.test\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['package.json', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
