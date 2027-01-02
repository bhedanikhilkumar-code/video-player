// GUARD-BUDGET: 30 s
// Round 16849 (w4): a deletion is named once, however many times the plan names it.
//
// w21's dumps, from 16828: the first request named one deletion, and the re-apply named the SAME path twice -
// deletions [app-1.475f7b19e0.js, app-1.475f7b19e0.js]. GitHub refuses a mutation that names a path for deletion twice, so the
// branch never moved and land.py found nothing to recover from: every bundle landing died there, which is why 16791's head and
// stale-path fix did not reach the symptom. The plan is built from several sources - the prep's printed line, --delete, and the
// bundle pointer step - so a path can arrive twice without anyone writing it twice.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, sys, urllib.error
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

def world(present):
    def api(method, path, body=None, tok=None, quiet=False):
        if '/contents/' in path:
            name = path.split('/contents/', 1)[1].split('?', 1)[0]
            if name in present:
                return {'name': name}
            raise urllib.error.HTTPError(path, 404, 'Not Found', {}, None)
        return {}
    return api

land.api = world({'app-1.old.js': {}, 'app-1.keep.js': {}})
out = {
  'twice': land.deletions_that_exist('tok', 'b' * 40, ['app-1.old.js', 'app-1.old.js']),
  'mixed': land.deletions_that_exist('tok', 'b' * 40, ['app-1.old.js', 'app-1.keep.js', 'app-1.old.js']),
}
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report the deletions it would send: ' + out.slice(-400));
const v = JSON.parse(m[1]);
assert.deepEqual(v.twice, ['app-1.old.js'],
  'a path named twice must be sent once - GitHub refuses the whole mutation for a duplicate deletion: ' + JSON.stringify(v.twice));
assert.deepEqual(v.mixed, ['app-1.old.js', 'app-1.keep.js'],
  'and the order the plan named them in is kept, with the duplicate dropped: ' + JSON.stringify(v.mixed));
console.log('ok - a deletion is named once, however many times the plan names it');
