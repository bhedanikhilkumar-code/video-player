// A prep script is scanned like everything else, so it must not carry a credential-shaped literal.
//
// 13341 shipped with its guard's negative samples written as real credential shapes, and the scan found them in the guard
// AND in scripts/prep-13341.py, which embeds the guard's text. 13361 fixed the guard; this fixes the prep that is still on
// main carrying the same three literals, which is why the scan went red again on 13394 - two rounds after the fix.
//
// The patterns below are assembled from fragments for the same reason the fixture is: this file is scanned too.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PREP = path.join(ROOT, 'scripts', 'prep-13341.py');

const shapes = {
  'an sk- style key': new RegExp('s' + 'k-' + 'live-[0-9a-f]{16,}'),
  'a ghp_ style token': new RegExp('g' + 'hp_' + '[A-Za-z0-9]{20,}'),
  'an AWS access key id': new RegExp('A' + 'KIA' + '[A-Z0-9]{12,}'),
  'a JWT': new RegExp('e' + 'yJ[A-Za-z0-9_-]{10,}' + '\\.' + 'eyJ[A-Za-z0-9_-]{10,}'),
};

test('scripts/prep-13341.py carries no credential-shaped literal', () => {
  assert.ok(fs.existsSync(PREP), 'the prep this round fixes is still in the tree');
  const text = fs.readFileSync(PREP, 'utf8');
  const found = [];
  for (const [what, pattern] of Object.entries(shapes)) {
    const hit = text.match(pattern);
    if (hit) found.push(what + ' at offset ' + hit.index + ': ' + hit[0].slice(0, 12) + '...');
  }
  assert.deepStrictEqual(found, [], 'no credential shape is written into the prep: ' + JSON.stringify(found));
});

test('the prep still holds the guard it re-applies, so the fix did not empty the file', () => {
  const text = fs.readFileSync(PREP, 'utf8');
  assert.match(text, /storage-key shape/, 'the prep still describes what it re-applies');
  assert.match(text, /GUARD_TEXT/, 'and still carries the guard text it writes');
  // the assembled form, which is what replaced the literals
  assert.match(text, /'sk' \+ '-live-' \+/, 'the sk- sample is assembled, not written');
});
