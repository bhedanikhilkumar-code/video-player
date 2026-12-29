// Round 13036 (w2, desk): declares_ledger must match a real declaration, not a literal backslash.
//
// 13032 added declares_ledger(module) so a module that lost rounds/NUMBERS.md's declaration is named instead of being reported
// as an unauthored row. Its pattern was written r'^(?:BASEFILE|WHOLEFILE)_\\d+ = "%s ' - a double backslash inside a raw
// string, so it asks for a literal backslash followed by "d" and can never match a line mkpatch writes. land.py printed
// "now declares rounds/NUMBERS.md" and then aborted on the very next check, on every landing path (both after --prep and
// after --reapply), which blocked every lane on main.
//
// The guard gives the predicate a REAL module in both directions, so a pattern that cannot match is red by name rather than
// green because it was never asked.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const declares = (modulePath) => {
  const script = [
    'import importlib.util, json',
    'spec = importlib.util.spec_from_file_location("land_under_test", ' + JSON.stringify(LAND) + ')',
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'print(json.dumps(mod.declares_ledger(' + JSON.stringify(modulePath) + ')))',
  ].join('\n');
  const out = spawnSync('python3', ['-c', script], { encoding: 'utf8' });
  if (out.status !== 0) return { error: (out.stderr || '').trim().split('\n').slice(-2).join(' | ') };
  return { value: JSON.parse(out.stdout) };
};

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r13036-'));
const SHA = 'a'.repeat(64);
const withLedger = path.join(dir, 'mod-with.py');
fs.writeFileSync(withLedger, [
  '# a patch module as mkpatch writes it',
  'WHOLEFILE_0 = "index.html ' + SHA + ' ' + SHA + '"',
  'BASEFILE_7 = "rounds/NUMBERS.md ' + SHA + '"',
  'WHOLEFILE_7 = "rounds/NUMBERS.md ' + SHA + ' ' + SHA + '"',
  '',
].join('\n'));

const otherFileOnly = path.join(dir, 'mod-other.py');
fs.writeFileSync(otherFileOnly, [
  'BASEFILE_3 = "docs/lane-notes/w2.md ' + SHA + '"',
  'WHOLEFILE_3 = "docs/lane-notes/w2.md ' + SHA + ' ' + SHA + '"',
  '',
].join('\n'));

const baseOnly = path.join(dir, 'mod-baseonly.py');
fs.writeFileSync(baseOnly, ['BASEFILE_9 = "rounds/NUMBERS.md ' + SHA + '"', ''].join('\n'));

const found = declares(withLedger);
assert.ok(!found.error, 'land.py has no declares_ledger(module): ' + found.error);
assert.equal(found.value, true, 'a module that declares rounds/NUMBERS.md was read as not declaring it - the pattern cannot match a real line');

assert.deepEqual(declares(otherFileOnly), { value: false }, 'a module that declares a different file was read as declaring the ledger');
assert.equal(declares(baseOnly).value, true, 'a module with only BASEFILE_n for the ledger was read as not declaring it');
assert.equal(declares(path.join(dir, 'does-not-exist.py')).value, false, 'a missing module was read as declaring the ledger');

fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS declares_ledger reads a real declaration and refuses everything else');
