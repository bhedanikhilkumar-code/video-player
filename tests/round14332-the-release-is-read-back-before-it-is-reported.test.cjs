// Round w13j: a landing reads the Release back before it says the release is done.
//
// Round 14285 has tag v87.9 on its merge and no Release at all, and `--resume` said "the tag v87.9 is on this merge, so this
// landing published it - the tag, its ref and the release dispatch are done" while only the tag existed. The user's rule is
// tag + Release + package per app round, and the tool reported all three from the tag alone.
//
// The guard drives the reader against a stub that answers 404 for one tag and 200 for another, so a reader that always says
// true and one that always says false both fail; and it checks that both places which speak about the release ask it first.
//
// Shown able to fail, by name: with the base's land.py there is no release_exists at all, and the probe reports AttributeError.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const out = execFileSync('python3', ['-c', `
import importlib.util, json, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def api(method, path, body=None, tok=None, quiet=False):
    if path.endswith('/releases/tags/v1.2'):
        raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
    if path.endswith('/releases/tags/v1.3'):
        return {'tag_name': 'v1.3'}
    raise AssertionError('unexpected call: ' + path)
m.api = api
print(json.dumps({'missing': m.release_exists('t', 'v1.2'), 'there': m.release_exists('t', 'v1.3')}))
`], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }), timeout: 20000 });
const r = JSON.parse(out.trim().split('\n').pop());
assert.equal(r.missing, false, 'a 404 from the release endpoint reads as no Release: ' + JSON.stringify(r));
assert.equal(r.there, true, 'a Release that is there reads as there: ' + JSON.stringify(r));

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(src.indexOf('is on this merge') > 0, 'the resume path still speaks about the tag on the merge');
const asks = (src.match(/release_exists\(tok, tag\)/g) || []).length;
assert.ok(asks >= 2, 'both places that speak about the release read it first (found ' + asks + ')');
assert.match(src, /dispatch_release_workflow\(tok, tag\)/, 'and there is one place that dispatches the workflow');
console.log('PASS a landing reads the Release back (404 -> no Release, 200 -> there) and both message sites ask it first');
