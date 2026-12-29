// Round 13718 (w4): 13706's ledger row says what its merge says, and 13704's stays corrected.
//
// 13704 landed correctly and its row carries 13702's title, because the prep for it was derived from 13702's prep and the row
// string in the copy was written with an escaped apostrophe, so the title replacement missed. The landing accepted it because
// verify_committed_ledger checks that a row EXISTS, not that it says what the merge says. This asserts the row, and drives the
// declaration the landing actually reads - declared_row_replacements() - so the correction survives merge_ledger_with_tip.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const ledger = path.join(root, 'rounds', 'NUMBERS.md');
const patch = path.join(root, 'scripts', 'patch-13718.py');
const WANT_13704 = '| 13704 | w4 | 2026-12-23 | Round 13704 (w4): a leaked claim is reported, not deleted |';
const WANT_13706 = '| 13706 | w4 | 2026-12-23 | Round 13706 (w4): row 13704 names its round |';

const rows4 = fs.readFileSync(ledger, 'utf8').split('\n').filter((l) => l.startsWith('| 13704 |'));
assert.equal(rows4.length, 1, 'rounds/NUMBERS.md has ' + rows4.length + ' row(s) for 13704');
assert.equal(rows4[0], WANT_13704, '13704\'s row does not say what its merge says: ' + rows4[0]);
const rows6 = fs.readFileSync(ledger, 'utf8').split('\n').filter((l) => l.startsWith('| 13706 |'));
assert.equal(rows6.length, 1, 'rounds/NUMBERS.md has ' + rows6.length + ' row(s) for 13706');
assert.equal(rows6[0], WANT_13706, '13706\'s row does not say what its merge says: ' + rows6[0]);

const others = fs.readFileSync(ledger, 'utf8').split('\n').filter((l) => l.startsWith('| 13702 |'));
assert.equal(others.length, 1, 'rounds/NUMBERS.md lost 13702\'s row');
assert.match(others[0], /a guard's fixture tree is removed/, '13702\'s row was changed: ' + others[0]);

assert.ok(fs.existsSync(patch), 'the round carries no patch module: ' + patch);
const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print('PROBE' + json.dumps(m.declared_row_replacements([${JSON.stringify(patch)}], ${JSON.stringify(root)})))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 700));
const declared = JSON.parse(line.slice(5));
assert.equal(declared['13704'], WANT_13704, 'the landing does not see a declared replacement for 13704: ' + JSON.stringify(declared));
assert.equal(declared['13706'], WANT_13706, 'the landing does not see a declared replacement for 13706: ' + JSON.stringify(declared));

console.log('PASS 13704 and 13706 each name their own round, 13702\'s row is untouched, and the landing sees both replacements declared');
