// Round 13210 (w12): a landing publishes its tag and its release, or it has not finished. The tag is cut on the merge commit
// through the API (a lane clone cannot push), annotated and unsigned, and the release workflow is dispatched with it - so what
// this guard pins is the three calls that make that true, and the two cases where the landing must refuse instead of warning.
// Driven against a stub API, because the question is what the landing does, not what GitHub answers.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const stub = path.join(__dirname, 'fixtures', 'release-stub-13210.py');
const MERGE = 'c'.repeat(40);

function drive(env) {
  const log = path.join(os.tmpdir(), 'rel-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.json');
  const script = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
code = 0
try:
    tag = m.publish_release("tok", "${MERGE}")
    out = {"tag": tag, "exit": 0}
except SystemExit as e:
    code = e.code
    out = {"exit": e.code}
out["calls"] = json.load(open(${JSON.stringify(log)})) if __import__("os").path.exists(${JSON.stringify(log)}) else []
print(json.dumps(out))
`;
  const file = path.join(os.tmpdir(), 'rel-drive-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  const out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_API_STUB: stub, VP_REL_LOG: log }, env || {}),
  });
  return JSON.parse(out.trim().split('\n').pop());
}

const posts = (calls, suffix) => calls.filter((c) => c.method === 'POST' && c.path.endsWith(suffix));

// 1. the tag goes on the merge commit, its ref goes up, and the workflow is dispatched with it
const ok = drive({ VP_REL_VERSION: '44.5.0' });
assert.equal(ok.tag, 'v44.5', 'the version 44.5.0 is the tag v44.5 (' + JSON.stringify(ok.tag) + ')');
const tagPost = posts(ok.calls, '/git/tags');
assert.equal(tagPost.length, 1, 'exactly one tag object is created');
assert.equal(tagPost[0].body.object, MERGE, 'the tag object points at the merge commit');
assert.equal(tagPost[0].body.tag, 'v44.5', 'the tag object carries the tag name');
const refPost = posts(ok.calls, '/git/refs');
assert.equal(refPost.length, 1, 'exactly one ref is created');
assert.equal(refPost[0].body.ref, 'refs/tags/v44.5', 'the ref is the tag ref');
assert.equal(refPost[0].body.sha, 'a'.repeat(40), 'the ref points at the tag object the landing made');
const dispatch = posts(ok.calls, '/dispatches');
assert.equal(dispatch.length, 1, 'the release workflow is dispatched once');
assert.match(dispatch[0].path, /package-release\.yml/, 'and it is the package-release workflow');
assert.deepEqual(dispatch[0].body.inputs, { tag: 'v44.5' }, 'with the tag it just published');
assert.equal(ok.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/git/tags')).length, 1,
  'nothing is published twice');

// 2. a tag that is already on origin is a caveat on a merge that has already happened, not a failure of it - round 13292
// changed this on purpose: the merge stands, the landing exits 0, and nothing is published over the tag that holds it
const taken = drive({ VP_REL_TAG_EXISTS: '1' });
assert.equal(taken.exit, 0, 'an already published tag ends the landing as done (' + JSON.stringify(taken.exit) + ')');
assert.equal(taken.tag, null, 'with nothing published (' + JSON.stringify(taken.tag) + ')');
assert.equal(posts(taken.calls, '/git/tags').length, 0, 'and no tag object is created');
assert.equal(posts(taken.calls, '/dispatches').length, 0, 'and no release is dispatched');

// 3. a version that is not the tenth-step shape has no tag to cut, and the landing says so rather than guessing one
const odd = drive({ VP_REL_VERSION: '44.5.1' });
assert.equal(odd.exit, 7, 'a patch-step version refuses with exit 7 (' + JSON.stringify(odd.exit) + ')');
assert.equal(posts(odd.calls, '/git/tags').length, 0, 'and nothing is published for it');

console.log('PASS the landing publishes an annotated tag on the merge and dispatches the release, and a taken tag is a caveat on a merge that already happened');
