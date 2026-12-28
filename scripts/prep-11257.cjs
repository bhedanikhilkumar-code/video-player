// Round 11257 (worker 14): the shelf's save button was disabled in a browser with no storage and said nothing about why.
// The app already has one way of saying this - window.vpWhyDisabled (round 8397) - so the shelf now uses it, with a
// sentence composed from the app's own words: the read line's "this browser cannot ... right now" and "your original
// files are unchanged", plus "offline copies" from the saving line. Idempotent.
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

const EN = 'This browser cannot save offline copies right now. Your original files are unchanged.';
const HI = '\u092f\u0939 \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 \u0905\u092d\u0940 \u0911\u092b\u093c\u0932\u093e\u0907\u0928 \u0915\u0949\u092a\u093f\u092f\u093e\u0901 \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0915\u0930 \u0938\u0915\u0924\u093e. \u0906\u092a\u0915\u0940 \u092e\u0942\u0932 \u092b\u093c\u093e\u0907\u0932\u0947\u0902 \u0928\u0939\u0940\u0902 \u092c\u0926\u0932\u0940\u0902.';
const GU = '\u0a86 \u0aac\u0acd\u0ab0\u0abe\u0a89\u0a9d\u0ab0 \u0a85\u0aa4\u0acd\u0aaf\u0abe\u0ab0\u0ac7 \u0a91\u0aab\u0ab2\u0abe\u0a87\u0aa8 \u0aa8\u0a95\u0ab2\u0acb \u0ab8\u0abe\u0a9a\u0ab5\u0ac0 \u0ab6\u0a95\u0aa4\u0ac1\u0a82 \u0aa8\u0aa5\u0ac0. \u0aa4\u0aae\u0abe\u0ab0\u0ac0 \u0aae\u0ac2\u0ab3 \u0aab\u0abe\u0a87\u0ab2\u0acb \u0aac\u0aa6\u0ab2\u0abe\u0a88 \u0aa8\u0aa5\u0ac0.';

const ANCHOR = 'pick.disabled=busy||!window.indexedDB;';
const ADDED = ANCHOR + `
      // Round 11257: a browser with no storage leaves this button dead, so it says why through the app's own helper.
      if(!window.indexedDB&&window.vpWhyDisabled)window.vpWhyDisabled(pick,"offline-save",T("This browser cannot save offline copies right now. Your original files are unchanged."));`;

if (s.indexOf('vpWhyDisabled(pick,"offline-save"') >= 0) {
  console.log('prep: the shelf save button already says why');
} else {
  if (s.split(ANCHOR).length - 1 !== 1) throw new Error('the save button paint line was not found exactly once');
  const msgAnchor = '"Offline files: {n} \u00b7 {size} of 250 MB"';
  if (s.split(msgAnchor).length - 1 !== 2) throw new Error('the shelf message block was not where it was expected');
  const entry = '"' + EN + '": ["' + HI + '", "' + GU + '"],\n      ';
  s = s.replace(ANCHOR, ADDED).replace(msgAnchor, entry + msgAnchor);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the shelf save button says why it cannot save');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11257.py', 'scripts/prep-11257.cjs',
  'tests/round11257-a-shelf-that-cannot-save-says-why.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11257.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11257.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11257.py');
