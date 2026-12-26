// Round 11275 (worker 14): the update chip answers a worker whose install failed. The chip listened for the new
// worker reaching "installed" and answered the found line; a worker whose install rejects ends in "redundant" and
// never gets there, so the only answer left was the twenty-second fallback for a slow download - "it will finish on
// its own" - for a deploy that will never install. The sentence is composed from the app's own words: "The update"
// and "finish" from the still-downloading line, "could not" from "Could not check.", and "Try again." verbatim.
// Idempotent.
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

const EN = "The update could not finish. Try again.";
const HI = "\u0905\u092a\u0921\u0947\u091f \u092a\u0942\u0930\u093e \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u093e. \u092b\u093f\u0930 \u0915\u094b\u0936\u093f\u0936 \u0915\u0930\u0947\u0902.";
const GU = "\u0a85\u0aaa\u0aa1\u0ac7\u0a9f \u0aaa\u0ac2\u0ab0\u0ac1\u0a82 \u0aa5\u0a88 \u0ab6\u0a95\u0acd\u0aaf\u0ac1\u0a82 \u0aa8\u0ab9\u0ac0\u0a82. \u0aab\u0ab0\u0ac0 \u0aaa\u0acd\u0ab0\u0aaf\u0abe\u0ab8 \u0a95\u0ab0\u0acb.";

const ANCHOR = 'if (nw.state === "installed") fin(T("A new version is ready - reload the page to use it."));';
const ADDED = ANCHOR + `
            // Round 11275 (worker 14): an install that fails ends in "redundant" and never reaches "installed", so
            // nothing answered and the twenty-second fallback told the person the update "will finish on its own".
            // The state is the answer; the timer was written for a slow download, not for a dead one.
            if (nw.state === "redundant") fin(T("The update could not finish. Try again."));`;
const MSG_ANCHOR = '    "Could not check. Try again.": [';

if (s.indexOf('nw.state === "redundant"') >= 0) {
  console.log('prep: the chip already answers a failed install');
} else {
  if (s.split(ANCHOR).length - 1 !== 1) throw new Error('the installed-state answer was not found exactly once');
  if (s.split(MSG_ANCHOR).length - 1 !== 1) throw new Error('the update message block was not where it was expected');
  const entry = '    "' + EN + '": ["' + HI + '", "' + GU + '"],\n';
  s = s.replace(ANCHOR, ADDED).replace(MSG_ANCHOR, entry + MSG_ANCHOR);
  fs.writeFileSync(file, s);
  execSync('node --check ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the chip answers a failed install, in three languages');
}

run('node scripts/vp-relink.cjs ' + currentBundle);
const newBundle = bundleName();
for (const f of fs.readdirSync(cwd)) {
  if (/^app-1\.[0-9a-f]{10}\.js$/.test(f) && f !== newBundle) { fs.unlinkSync(cwd + '/' + f); console.log('prep: removed stray ' + f); }
}

const files = ['index.html', newBundle, 'docs/lane-notes/w14.md', 'scripts/patch-11275.py', 'scripts/prep-11275.cjs',
  'tests/round11275-the-update-that-cannot-install-says-so.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11275.py ' + base + ' ' + ['index.html', newBundle, 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
fs.appendFileSync(cwd + '/scripts/patch-11275.py', 'WHOLEFILE_9 = "' + oldBundle + ' ' + oldSha + ' absent"\n');
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + oldBundle);
console.log('patch scripts/patch-11275.py');
