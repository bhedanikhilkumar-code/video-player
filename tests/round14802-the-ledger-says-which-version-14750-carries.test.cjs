// Guard: the ledger says which version round 14750 carries at its merge.
// Run with: node tests/round14802-the-ledger-says-which-version-14750-carries.test.cjs
// GUARD-BUDGET 20
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const lines = fs.readFileSync(path.join(root, 'rounds/NUMBERS.md'), 'utf8').split('\n');
const row = lines.find((l) => /^\|\s*14750\s*\|/.test(l));
assert.ok(row, 'the ledger has a row for 14750');
assert.ok(/112\.2\.0/.test(row), 'the 14750 row names the version it carries at its merge (112.2.0): ' + row.trim().slice(0, 160));
assert.ok(/never paid/.test(row), 'the 14750 row says its version was never paid: ' + row.trim().slice(0, 160));
console.log('ok - ' + root + ' records 14750 as carrying 112.2.0');
