// GUARD-NEEDS-LANDING: it reads the vault token that only a lane box has
// Round 13351 (lane 13): the desk allocates a version with every number, and the prep derived its own bump from
// package.json instead - so two lanes derived 50.9.0 from one base and the second was refused at the merge on a tag that
// was already published. This proves the two halves that make the collision impossible and the one that makes a silent
// fallback impossible.
//
//   node tests/round13351-the-version-comes-with-the-number.test.cjs
//
// It drives the functions rather than a live claim, because a guard that needed a real collision would only run on the
// night the bug happens.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const py = (code) => execFileSync('python3', ['-c', code], { cwd: root, encoding: 'utf8' }).trim();
const pyFail = (code) => spawnSync('python3', ['-c', code], { cwd: root, encoding: 'utf8' });

const LOAD = [
  'import importlib.util, sys',
  "spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')",
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
].join('\n');

// One step past everything seen: a tag alone, and a tag plus a claim from another lane on the same base.
assert.equal(py(LOAD + "\nprint(m.bump_past({'51.1'}))"), 'v51.2', 'a single published version is stepped past');
assert.equal(py(LOAD + "\nprint(m.bump_past({'51.1', 'v51.2'}))"), 'v51.3', 'a version claimed by another lane is stepped past too');
assert.equal(py(LOAD + "\nprint(m.bump_past(set()))"), 'v36.3', 'with nothing seen the first version is offered');

// The collision case directly: two lanes claiming from one base must not be handed the same version.
const first = py(LOAD + "\nprint(m.bump_past({'51.1'}))");
const second = py(LOAD + "\nprint(m.bump_past({'51.1', '" + first + "'}))");
assert.notEqual(first, second, 'two claims from one base get two different versions, saw ' + first + ' twice');

// A round with no allocated version must stop the prep rather than fall back to a bump of package.json.
const none = pyFail(LOAD + "\nimport sys\nsys.argv = ['land.py', '--version-for', '99999']\nm.main()");
assert.notEqual(none.status, 0, 'a round with no allocated version stops instead of producing one');
assert.ok(/has no version allocated/.test(String(none.stderr || '') + String(none.stdout || '')),
  'and it says why, saw ' + JSON.stringify(String(none.stderr || none.stdout || '').slice(-160)));

console.log('PASS 13351: the version steps past tags and claims, two claims from one base differ, and no allocation stops the prep');
