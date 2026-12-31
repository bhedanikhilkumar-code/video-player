// Round 13210 (w12): a claim names a NUMBER and nothing else. Round 12919 had the claim allocate a version as well, and a
// version handed out at claim time is wrong the moment another round lands - w9's claim for 13222 promised v41.8 while main
// went to 41.9. Two facts to pin: claiming a number creates no refs/versions/*, and breaking a claim deletes the version refs
// that named that round, so a handed-back number does not leave a version looking reserved.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const stub = path.join(__dirname, 'fixtures', 'release-stub-13210.py');

function py(body, env) {
  const log = path.join(os.tmpdir(), 'rel2-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.json');
  const file = path.join(os.tmpdir(), 'rel2-drive-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, body.split('__LOG__').join(JSON.stringify(log)));
  const out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_REL_LOG: log }, env || {}),
  });
  return JSON.parse(out.trim().split('\n').pop());
}

// 1. claiming a number creates the claim ref and nothing else - no version rides with it
const claim = py(`
import importlib.util, json, os
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code = 0
# claim_number, not main(): main() re-execs into the tooling land.py origin/main carries, which would test the published
# file rather than the one this round changes.
try:
    m.claim_number("tok", "99177", "w12", "a guard driving the claim path")
except SystemExit as e:
    code = e.code
log = json.load(open(__LOG__)) if os.path.exists(__LOG__) else []
print(json.dumps({'code': code, 'calls': log}))
`, {});

const created = claim.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/git/refs'));
const versionRefs = created.filter((c) => String((c.body || {}).ref || '').startsWith('refs/versions/'));
assert.equal(versionRefs.length, 0,
  'claiming a number creates no version ref (' + JSON.stringify(created.map((c) => (c.body || {}).ref)) + ')');
assert.ok(created.some((c) => String((c.body || {}).ref || '') === 'refs/claims/99177'),
  'and it does create the claim ref it exists for (' + JSON.stringify(created.map((c) => (c.body || {}).ref)) + ')');

// 2. breaking a claim deletes the version refs that named that round, and leaves the ones that name another round
const released = py(`
import importlib.util, json, os
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
gone = m.release_version_refs("tok", 13222)
log = json.load(open(__LOG__)) if os.path.exists(__LOG__) else []
print(json.dumps({'gone': gone, 'calls': log}))
`, {VP_REL_VERSIONS: JSON.stringify([
  {name: 'v41.8', sha: 'f'.repeat(40), message: 'version v41.8 claimed by w9 with round 13222 - a promise'},
  {name: 'v41.9', sha: 'e'.repeat(40), message: 'version v41.9 claimed by w3 with round 13223 - another promise'},
])});
assert.deepEqual(released.gone, ['v41.8'], 'only the version naming round 13222 goes (' + JSON.stringify(released.gone) + ')');
const deletes = released.calls.filter((c) => c.method === 'DELETE');
assert.equal(deletes.length, 1, 'exactly one ref is deleted');
assert.match(deletes[0].path, /\/git\/refs\/versions\/v41\.8$/, 'and it is v41.8 (' + deletes[0].path + ')');

console.log('PASS a claim names a number, and the version refs that named it die with it');
