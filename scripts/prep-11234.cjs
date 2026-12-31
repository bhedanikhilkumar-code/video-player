// Round 11234 (worker 14): the bundle restore's review line said "Bundle verified: 1 files" for a one-file bundle. The
// app already has the way to say this - __vpCountLine picks a singular or plural sentence and translates the one it
// picked - so the review gets its singular, composed from the app's own words: the plural's words for "files" become the
// singular the app already uses in its "re-save the original file" sentence. The singular entry is derived from the
// plural entry in the file, so this prep works whether or not round 10509's size fix is already in. Idempotent.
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
let file = cwd + '/' + currentBundle;
let s = fs.readFileSync(file, 'utf8');

if (s.indexOf('__vpCountLine("Bundle verified: {n} file') >= 0) {
  console.log('prep: the review line already has its singular');
} else {
  const entry = s.match(/"Bundle verified: \{n\} files, \{size\}([^"]*)": \["([^"]*)", "([^"]*)"\]/);
  if (!entry) throw new Error('the plural review entry was not found');
  const tail = entry[1], hi = entry[2], gu = entry[3];
  const singularKey = 'Bundle verified: {n} file, {size}' + tail;
  const HI_PLURAL = '\u092b\u093c\u093e\u0907\u0932\u0947\u0902', HI_ONE = '\u092b\u093c\u093e\u0907\u0932';
  const GU_PLURAL = '\u0aab\u0abe\u0a87\u0ab2\u0acb', GU_ONE = '\u0aab\u0abe\u0a87\u0ab2';
  const hiOne = hi.split(HI_PLURAL).join(HI_ONE);
  const guOne = gu.split(GU_PLURAL).join(GU_ONE);
  if (hiOne === hi || guOne === gu) throw new Error('the plural words were not where they were expected');
  const pluralEntry = entry[0];
  s = s.replace(pluralEntry, pluralEntry + ',\n      "' + singularKey + '": ["' + hiOne + '", "' + guOne + '"]');
  const call = s.match(/bundleImportStatus437\('(Bundle verified: \{n\} files, \{size\}[^']*)',(\{[^}]*\})\)/);
  if (!call) throw new Error('the review call site was not found');
  s = s.replace(call[0], 'bundleImportStatus437(window.__vpCountLine(' + JSON.stringify(singularKey) + ',' + JSON.stringify(call[1]) + ',draft.length,' + call[2] + '))');
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the review line has its singular, and the call picks by count');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11234.py', 'scripts/prep-11234.cjs',
  'tests/round11234-a-one-file-bundle-review-says-one-file.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11234.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11234.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11234.py');
