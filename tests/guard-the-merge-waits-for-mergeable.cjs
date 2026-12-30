// GUARD-BUDGET: 60 s
// Round 16321 (w13), from main: w19's 16312 got 405 with mergeable=None mergeable_state=unknown on every merge call.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def wait_for_mergeable(tok, number, pull=None, sleep=None, pauses=(1, 2, 3, 5), limit=15)'), 'the merge waits for a verdict');
const put = src.indexOf("return api('PUT', '/repos/%s/pulls/%s/merge' % (REPO, pull['number']), _body, tok=tok)");
assert.ok(put > 0, 'the merge sends a body it built');
assert.ok(src.indexOf('wait_for_mergeable(tok, pull.get(\'number\'), pull)') < put, 'and waits before it is asked');
assert.ok(src.includes("_body['sha'] = _head"), 'the merge carries the head it read');

const probe = `
import sys, time
sys.path.insert(0, 'scripts')
import land

reads = []
class FakeTime:
    def __init__(self): self.slept = []
    def sleep(self, n): self.slept.append(n)

# 1. a pull request that reads None twice and then true: the wait stops as soon as the verdict arrives
answers = [{'mergeable': None}, {'mergeable': None}, {'mergeable': True, 'head': {'sha': 'h1'}}]
def fake_api(method, path, body=None, tok=None, quiet=False):
    reads.append((method, path))
    return answers.pop(0)
land.api = fake_api
t = FakeTime()
got = land.wait_for_mergeable('tok', 8112, {'mergeable': None}, sleep=t.sleep, pauses=(1, 2, 3, 5), limit=15)
assert got.get('mergeable') is True, got
assert t.slept == [1, 2, 3], 'it waited exactly until the verdict: ' + repr(t.slept)
assert got['head']['sha'] == 'h1', got

# 2. a verdict that never arrives is asked anyway, and the wait is bounded
answers[:] = [{'mergeable': None}, {'mergeable': None}, {'mergeable': None}, {'mergeable': None}]
t2 = FakeTime()
got2 = land.wait_for_mergeable('tok', 8114, {'mergeable': None}, sleep=t2.sleep, pauses=(1, 2, 3, 5), limit=6)
assert sum(t2.slept) <= 6, 'the wait is bounded: ' + repr(t2.slept)
assert got2.get('mergeable') is None, got2

# 3. a pull request that already has a verdict is not waited on at all
t3 = FakeTime()
got3 = land.wait_for_mergeable('tok', 8116, {'mergeable': True, 'head': {'sha': 'h9'}}, sleep=t3.sleep)
assert t3.slept == [], 'no wait when the verdict is there: ' + repr(t3.slept)
assert got3['head']['sha'] == 'h9', got3
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the merge waits for mergeable and sends the head it read');
