// Guard: the lane note carries the measured accessibility surface, naming the rounds that fixed what it found.
// Run with: node tests/round14927-the-accessibility-surface-is-written-down.test.cjs
// GUARD-BUDGET 20
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const note = fs.readFileSync(path.join(root, 'docs/lane-notes/w4.md'), 'utf8');
assert.ok(/the accessibility surface, measured/.test(note), 'the lane note has the accessibility section');
['14850', '14861', '14919'].forEach((n) => assert.ok(note.includes(n), 'the section names round ' + n));
assert.ok(/Target size/.test(note) && /Reduced motion/.test(note) && /Status messages/.test(note), 'the section covers targets, motion and status messages');
console.log('ok - ' + root + ' records the measured accessibility surface');
