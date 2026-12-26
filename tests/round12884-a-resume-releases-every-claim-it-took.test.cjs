// GUARD-BUDGET: 15 s - one python driver with fake API calls, and it finishes in about 1 s.
//
// Round 12884 (w4): a resume releases every claim the landing took, and only those.
//
// w19's stack B at 03:26: --resume released the first round's claim and left the later round's number held, because the
// title was read for one number. The resume path is the ordinary path for a landing cut past its merge, so every cut stack
// left claims behind - numbers no landing can match.
//
// The obvious fix is unsafe and this holds the reason: clear_own_claim deletes refs/claims/<n> without asking who holds it,
// so clearing every number a title names would take another lane's number. The driver fakes the API and the claims read,
// so what it measures is the decision the function makes, not a sentence it prints.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import contextlib, importlib.util, io, json

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}

def run(title, claims):
    deleted, printed = [], []
    # the fake keeps state: a DELETE removes the claim, so the read-back that follows sees it gone. A fake that kept
    # reporting the claim present would fail every cleanup and the driver would measure the fake, not the function.
    state = dict(claims)
    def fake_api(method, path, tok=None, **kw):
        if method == 'DELETE':
            deleted.append(path)
            state.pop(path.rsplit('/', 1)[-1], None)
        return {}
    def fake_claims(tok):
        return dict(state)
    land.api = fake_api
    land.claims_now = fake_claims
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        ok = land.clear_claims_after_resume('tok', title)
    printed = buf.getvalue()
    return ok, deleted, printed

def by_lane(number, lane):
    return {str(number): {'message': 'number %s claimed 2026-12-20 by %s - a round' % (number, lane)}}

out['has_function'] = hasattr(land, 'clear_claims_after_resume')

def run_old(title, claims):
    if not hasattr(land, 'clear_claim_after_resume'):
        return None
    deleted = []
    state = dict(claims)
    def fake_api(method, path, tok=None, **kw):
        if method == 'DELETE':
            deleted.append(path)
            state.pop(path.rsplit('/', 1)[-1], None)
        return {}
    land.api = fake_api
    land.claims_now = lambda tok: dict(state)
    with contextlib.redirect_stdout(io.StringIO()):
        land.clear_claim_after_resume('tok', title)
    return len(deleted)

out['old_stack_deleted'] = run_old('Round 900011 (w4): the first half and Round 900012 (w4): the second half',
                                   {**by_lane(900011, 'w4'), **by_lane(900012, 'w4')})

# 1. a stack title naming two rounds, both held by this lane: both claims go
ok, deleted, _ = run('Round 900001 (w4): the first half and Round 900002 (w4): the second half',
                     {**by_lane(900001, 'w4'), **by_lane(900002, 'w4')})
out['stack_deleted'] = len(deleted)
out['stack_ok'] = ok

# 2. the same title where the second number is another lane's: that claim is left alone, and the reason is printed
ok, deleted, printed = run('Round 900003 (w4): the first half and Round 900004 (w4): the second half',
                           {**by_lane(900003, 'w4'), **by_lane(900004, 'w9')})
out['mixed_deleted'] = len(deleted)
out['mixed_printed'] = 'w9' in printed and 'leaves it alone' in printed

# 3. a title that mentions another lane's round in passing: only its own number is cleared
ok, deleted, _ = run('Round 900005 (w4): repairs what Round 900006 (w9) left open',
                     {**by_lane(900005, 'w4'), **by_lane(900006, 'w9')})
out['passing_deleted'] = len(deleted)

# 4. a title with no round at all: nothing is deleted and it does not fail
ok, deleted, _ = run('a title with no round in it', {**by_lane(900007, 'w4')})
out['none_deleted'] = len(deleted)
out['none_ok'] = ok

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.has_function, true, 'clear_claims_after_resume exists');
assert.equal(r.stack_deleted, 2, 'a two-round stack title clears both claims: ' + r.stack_deleted);
assert.equal(r.stack_ok, true, 'and reports success');
assert.ok(r.old_stack_deleted === null || r.old_stack_deleted === 1,
  'the single-number release, where it still exists, clears one of the two - the defect this round repairs: ' + r.old_stack_deleted);
assert.equal(r.mixed_deleted, 1, 'a number held by another lane is not cleared: ' + r.mixed_deleted);
assert.equal(r.mixed_printed, true, 'and the log says whose claim it left alone');
assert.equal(r.passing_deleted, 1, 'a title that mentions another lane round clears only its own: ' + r.passing_deleted);
assert.equal(r.none_deleted, 0, 'a title with no round clears nothing');
assert.equal(r.none_ok, true, 'and does not fail the resume');

console.log('round 12884: a resume releases every claim it took, and leaves another lane\'s claim alone');
