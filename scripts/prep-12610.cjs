// Round 12610 (worker 14): the offline shelf refuses files it has room for.
//
// The card promises the shelf's limits - "Up to 20 files, 100 MB each and 250 MB total" - and save() enforces exactly
// those. The picker had a second, unspoken limit: it took the first twenty files of a selection and counted everything
// after them as "Not saved", whatever the shelf held. Measured on the real page with twenty-one chosen files where one
// file is given twice (one entry to the shelf, reported as "Already saved"): the shelf filled nineteen of its twenty
// places and the status line said "Saved: 19. Already saved: 1. Not saved: 1." plus the hint to stay "within the shelf
// limits", while the count line right above it read 19 of 250 MB. The shelf had room; the picker refused the file.
//
// The repair: the picker stops deciding. It walks every chosen file and lets save() answer, which is the only place that
// knows the shelf's count, its total size and the per-file cap. "Not saved" then means what it says.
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

const OLD_COUNTS = 'failed:Math.max(0,chosen.length-20)};';
const OLD_LOOP = 'for(var i=0;i<Math.min(chosen.length,20);i++){';
const ANCHOR = '    input.addEventListener(\'change\',async function(){if(busy)return;var chosen=Array.from(input.files||[]);';
const NEW_COUNTS = 'failed:0};';
const NEW_LOOP = 'for(var i=0;i<chosen.length;i++){';
const NOTE = '    // Round 12610 (worker 14): the picker used to stop at the twentieth chosen file and count the rest as\n' +
'    // "Not saved", whatever the shelf held - so a batch holding one file twice filled nineteen of the twenty places and\n' +
'    // told the person the shelf limits had refused the last file. save() is the only place that knows the count, the total\n' +
'    // size and the per-file cap, so the picker now walks every chosen file and lets it answer.\n';

if (s.indexOf(NOTE) >= 0 && s.indexOf(NEW_LOOP) >= 0 && s.indexOf(NEW_COUNTS) >= 0) {
  console.log('prep: the picker already walks every chosen file');
} else {
  if (s.split(ANCHOR).length - 1 !== 1) throw new Error('the shelf picker\'s change handler was not found exactly once');
  if (s.split(OLD_COUNTS).length - 1 !== 1) throw new Error('the pre-counted "failed" was not found exactly once');
  if (s.split(OLD_LOOP).length - 1 !== 1) throw new Error('the twenty-file loop was not found exactly once');
  s = s.replace(ANCHOR, NOTE + ANCHOR).replace(OLD_COUNTS, NEW_COUNTS).replace(OLD_LOOP, NEW_LOOP);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the picker walks every chosen file and lets save() decide');
}

// The rename relink does, done here (the same four steps prep-pending-fsnote.cjs uses): rename to the content hash, point
// index.html at the new name, record it in scripts/bundles.manifest, and leave the old name gone.
let newBundle = currentBundle;
{
  const body = fs.readFileSync(file, 'utf8');
  const want = 'app-1.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === currentBundle) {
    console.log('unchanged: ' + currentBundle + ' already carries the hash of its content');
  } else {
    fs.writeFileSync(cwd + '/' + want, body);
    fs.unlinkSync(file);
    const html2 = fs.readFileSync(cwd + '/index.html', 'utf8');
    if (html2.indexOf('"' + currentBundle + '"') < 0) throw new Error('index.html does not point at ' + currentBundle);
    fs.writeFileSync(cwd + '/index.html', html2.replace('"' + currentBundle + '"', '"' + want + '"'));
    const manPath = cwd + '/scripts/bundles.manifest';
    const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
      const parts = line.trim().split(' ');
      if (parts[0] === currentBundle) return want + ' ' + want.split('.')[1];
      return line;
    }).join('\n');
    fs.writeFileSync(manPath, man);
    console.log('renamed ' + currentBundle + ' -> ' + want + ' and relinked index.html');
    console.log('recorded ' + want + ' in scripts/bundles.manifest');
    newBundle = want;
  }
}

// The picture the round is decided by: the shelf holding twenty files with "Not saved: 0" under it.
const evidenceDir = cwd + '/docs/lane-notes/w14-evidence';
const roundTag = (require('path').basename(__filename).match(/^prep-([0-9A-Za-z-]+)\.cjs$/) || [])[1] || 'pending';
const shot = '/downloads/shelf-room.png';
if (!fs.existsSync(shot)) throw new Error('the measurement picture is missing: ' + shot);
fs.mkdirSync(evidenceDir, { recursive: true });
const rel = 'docs/lane-notes/w14-evidence/round-' + roundTag + '-the-shelf-takes-every-file-it-has-room-for.png';
fs.copyFileSync(shot, evidenceDir + '/' + rel.split('/').pop());
const sha = crypto.createHash('sha256').update(fs.readFileSync(evidenceDir + '/' + rel.split('/').pop())).digest('hex');
console.log('evidence ' + rel + ' ' + sha);
console.log('WHOLEFILE_11 = "' + rel + ' absent ' + sha + '"');

const namedBundle = bundleName();
if (namedBundle !== newBundle) throw new Error('index.html names ' + namedBundle + ' but the rename produced ' + newBundle);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-1\.[0-9a-f]{10}\.js$/.test(f) || f === newBundle) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) { tracked = false; }
  if (tracked) { console.log('prep: left tracked bundle alone ' + f); continue; }
  fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f);
}
console.log('WHOLEFILE_1 = "' + oldBundle + ' ' + oldSha + ' absent"');
console.log('base ' + base);
console.log('old ' + oldBundle + ' ' + oldSha);
console.log('new ' + newBundle);

const pathMod = require('path');
const roundFile = __filename.match(/prep-([0-9A-Za-z-]+)\.cjs$/);
const roundId = roundFile ? roundFile[1] : '';
const testFile = roundId ? (fs.readdirSync(pathMod.join(cwd, 'tests')).filter((f) => f.indexOf('round' + roundId + '-') === 0 && /\.browser\.cjs$/.test(f))[0] || '') : '';
console.log('files ' + ['index.html', newBundle, 'scripts/bundles.manifest', 'docs/lane-notes/w14.md', 'scripts/patch-' + roundId + '.py', 'scripts/prep-' + roundId + '.cjs', 'tests/' + testFile, rel].join(' '));
