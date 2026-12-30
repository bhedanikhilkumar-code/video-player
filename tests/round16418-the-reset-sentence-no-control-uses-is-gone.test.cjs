// Round 16418 (w2): two sentences promised a settings reset that no control on the page can make.
// Measured on the base: with the settings section expanded and every details opened, the page has no global settings-reset
// control - the only reset controls are the per-section ones (swReset417, tmReset418, ivReset419, subReset314 and their
// neighbours) - and no button, link or role=button has a text or aria-label matching /reset all|defaults|all settings/.
// The two confirm sentences that describe that reset sit in the message table with no caller. Dead text that promises a
// feature is still a promise: this guard holds the app to not carrying them, and to the table still carrying the strings
// that are live beside them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const DEAD = 'Reset all settings to their defaults';
const bundles = fs.readdirSync(root).filter((f) => /^app-[0-9]+\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundles.length >= 1, 'the page ships at least one bundle, the tree carries ' + bundles.length);
for (const f of bundles) {
  const text = fs.readFileSync(path.join(root, f), 'utf8');
  assert.equal(text.indexOf(DEAD), -1, 'no bundle carries the reset sentence no control uses: ' + f + ' still does');
}
const app1 = bundles.filter((f) => f.indexOf('app-1.') === 0);
assert.equal(app1.length, 1, 'the tree carries exactly one app-1 bundle, it carries ' + app1.length);
const one = fs.readFileSync(path.join(root, app1[0]), 'utf8');
assert.ok(one.indexOf('Remove older than:') >= 0, 'the message table is still there - "Remove older than:" is a live string in it');
assert.ok(one.indexOf('Clear this day') >= 0, 'and so is "Clear this day"');
console.log('PASS the two settings-reset sentences no control uses are gone from every bundle, and the live strings beside them are still there');
