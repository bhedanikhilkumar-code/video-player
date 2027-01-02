// Round 13292 (w12): w19's 13248 merged cleanly at 47002390 and then reported a failure, because the version it carried was
// its base's and the tag it tried to publish was w3's. Once the merge is on origin the landing has happened: a taken tag is a
// caveat, printed with the commit that holds it, and the landing finishes as done. A lane that reads "aborted" after a good
// merge re-lands the round, which is worse than a merge with an untagged version.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const stub = path.join(__dirname, 'fixtures', 'release-stub-13210.py');
const MERGE = 'c'.repeat(40);

function drive(env) {
  const log = path.join(os.tmpdir(), 'caveat-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.json');
  const script = `
import importlib.util, json, os
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code, tag = 0, None
try:
    tag = m.publish_release("tok", "${MERGE}")
except SystemExit as e:
    code = e.code
calls = json.load(open(${JSON.stringify(log)})) if os.path.exists(${JSON.stringify(log)}) else []
print(json.dumps({"code": code, "tag": tag, "calls": calls}))
`;
  const file = path.join(os.tmpdir(), 'caveat-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_REL_LOG: log }, env || {}),
  });
  return JSON.parse(out.trim().split('\n').pop());
}

// the tag is already somebody else's: the landing does not fail, it says so, and it publishes nothing
const taken = drive({ VP_REL_TAG_EXISTS: '1', VP_REL_VERSION: '46.8.0' });
assert.equal(taken.code, 0, 'a taken tag does not fail the landing (' + JSON.stringify(taken.code) + ')');
assert.equal(taken.tag, null, 'and nothing is published (' + JSON.stringify(taken.tag) + ')');
const writes = taken.calls.filter((c) => c.method === 'POST');
assert.deepEqual(writes, [], 'no tag object, no ref and no dispatch is created (' + JSON.stringify(writes) + ')');

// and the free case still publishes, so the caveat path has not swallowed the working one
const free = drive({ VP_REL_VERSION: '46.9.0' });
assert.equal(free.code, 0, 'a free tag publishes and exits 0 (' + JSON.stringify(free.code) + ')');
assert.equal(free.tag, 'v46.9', 'with the tag the version names (' + JSON.stringify(free.tag) + ')');

console.log('PASS a taken tag is a caveat on a merge that already happened, and a free tag still publishes');
