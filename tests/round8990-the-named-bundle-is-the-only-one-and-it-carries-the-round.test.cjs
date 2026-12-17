// Round 8990: the tree carries exactly the bundles index.html names, and the page ships the round it says it does.
//
// origin/main carried six app bundles and index.html named five: app-1.24b2714a6c.js sat beside the one the page loads,
// left behind when cd7c276f added app-1.027faac74d.js without deleting it. Every lane's gate refused until it was gone.
//
// The second half is the check w10 used to settle which bundle was live, kept as a rule: the file index.html names must
// contain a marker the newest round introduced. That proves the bytes being shipped carry the change, which a stray
// bundle alone does not.
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 1. check-bundles: every bundle in the tree is named by index.html, and every name it uses is present
let out = '';
try {
  out = execFileSync('sh', ['scripts/check-bundles.sh'], { cwd: ROOT, encoding: 'utf8' });
} catch (e) {
  assert.fail('check-bundles refused the tree: ' + String(e.stdout || '') + String(e.stderr || ''));
}
assert.ok(/app bundle\(s\) named by their own content hash and pointed at by index\.html/.test(out),
  'check-bundles should say the bundles are named and pointed at: ' + out.trim());

// 2. the named bundle carries w15's round, by marker: the fix it introduced is in the bytes the page loads
// Round 8998: the name comes from page-source, not from index.html read directly (round 9351 refuses the latter).
const pageSource = require('./page-source.cjs');
const named = pageSource.namedScripts().find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page should name an app-1 bundle');
const bundle = fs.readFileSync(path.join(ROOT, named), 'utf8');
assert.ok(/ten thousand|10,000/.test(bundle),
  'the bundle index.html names should carry the round-10903 marker (the 10,000-favourite fix), so the page ships it: ' + named);

// 3. and no second app-1 bundle is sitting in the tree unmentioned
const strays = fs.readdirSync(ROOT).filter((f) => /^app-1\.[0-9a-f]+\.js$/.test(f) && f !== named);
assert.deepStrictEqual(strays, [], 'only the bundle index.html names may sit in the tree: ' + strays.join(', '));

console.log('round 8990: ' + named + ' is the only app-1 bundle in the tree, it carries the round-10903 marker, and '
  + 'check-bundles is green');
