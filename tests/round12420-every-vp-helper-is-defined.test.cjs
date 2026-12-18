// Every vp* identifier the app calls must have a definition in the app.
//
// Round 12414 renamed fourteen call sites to vpAddedSince12414 while the helper kept its own name, so all fourteen
// replace-the-queue undos threw a ReferenceError before they could offer Undo. This test runs the standalone check that
// lives in scripts/check-vp-identifiers.cjs, so the gate and this test cannot drift apart.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const out = execFileSync(process.execPath, [path.join(root, 'scripts', 'check-vp-identifiers.cjs'), root], {
  encoding: 'utf8'
});
assert.match(out, /^OK: \d+ vp\* names called, all defined/,
  'the vp* identifier check must report OK: ' + JSON.stringify(out));
console.log(out.trim());
