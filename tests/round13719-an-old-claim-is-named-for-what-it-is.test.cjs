// Round 13719 (w4): an old claim is named for what it is - landed, abandoned PR, or never staged.
//
// 13704's version called every old claim "never landed", and that was false for 37 of the 60 that existed at 20:59: they had
// landed and their ref was never dropped, which is the landing's release bug, not a lane forgetting. w20 supplied the third case:
// a conflicted merge leaves the branch and the claim with no ledger row, so the work is committed and the lane is blocked twice.
// One sentence for all three sent fourteen lanes after refs that were not theirs. This drives the classifier, the git reader that
// supplies the ledger and branch sets, and claims_now() - the path that prints the line - with stubs for each kind.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, datetime, importlib.util, io, json, re
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(root)}
r = {}

ledger, branches = m.claim_context(root)
local = set(re.findall(r'^\\| (\\d+) \\|', open(root + '/rounds/NUMBERS.md', encoding='utf-8').read(), re.M))
r['ledger_count'] = len(ledger)
# The tree carries this round's row before it is on main, so at most one local row may be missing from origin's ledger.
r['ledger_missing_local'] = sorted(local - ledger)
r['has_own_row'] = '13718' in ledger
r['branch_count'] = len(branches)
r['branches_are_numbers'] = all(b.isdigit() for b in branches)

claims = {
    '13702': {'age': 9000, 'message': 'number 13702 claimed 2026-12-23T10:00:00Z by w4 - landed'},
    '13600': {'age': 9000, 'message': 'number 13600 claimed 2026-12-23T10:00:00Z by w19 - abandoned'},
    '99999': {'age': 9000, 'message': 'number 99999 claimed 2026-12-23T10:00:00Z by w9 - never staged'},
    '77777': {'age': 60, 'message': 'number 77777 claimed 2026-12-23T20:00:00Z by w2 - fresh'},
    '66666': {'age': None, 'message': '', 'unknown': True},
    '55555': {'age': 7200, 'message': 'number 55555 claimed 2026-12-23T18:40:00Z by w13 - at the bound'},
}
leaks = m.claim_leaks(claims, ledger={'13702', '55555'}, branches={'13600'})
r['kinds'] = [(l['number'], l['kind']) for l in leaks]
r['sentence'] = m.claim_leak_sentence(leaks, branches_known=True)
r['caveat'] = m.claim_leak_sentence(m.claim_leaks({'99999': {'age': 9000, 'message': ' by w9 - x'}},
                                                  ledger=set(), branches=set()), branches_known=False)
r['empty'] = m.claim_leak_sentence(m.claim_leaks({}, ledger=set(), branches=set()))
r['no_context'] = [(l['number'], l['kind']) for l in m.claim_leaks({'99999': {'age': 9000, 'message': ' by w9 - x'}})]

refs = [{'ref': 'refs/claims/13702', 'object': {'sha': 'a'}},
        {'ref': 'refs/claims/13600', 'object': {'sha': 'b'}},
        {'ref': 'refs/claims/99999', 'object': {'sha': 'c'}}]
ages = {'a': 9000, 'b': 9000, 'c': 9000}
who = {'a': '13702', 'b': '13600', 'c': '99999'}
now = datetime.datetime.now(datetime.timezone.utc)
def fake_api(method, path, tok=None, **kw):
    if 'matching-refs' in path:
        return refs
    if 'git/commits/' in path:
        sha = path.rsplit('/', 1)[-1]
        when = now - datetime.timedelta(seconds=ages[sha])
        return {'message': 'number %s claimed 2026-12-23T10:00:00Z by w4 - x' % who[sha],
                'committer': {'date': when.strftime('%Y-%m-%dT%H:%M:%SZ')}}
    return {}
m.api = fake_api
m.claim_message = lambda sha: None
m.claim_message_remember = lambda sha, info: None
m._claim_api_is_real = lambda: False
m.claim_cache_file = lambda: '/tmp/claim-cache-unused.json'
m.claim_context = lambda _root=None: ({'13702'}, {'13600'})
m._CLAIM_LEAK_SAID = False
buf = io.StringIO()
with contextlib.redirect_stderr(buf):
    m.claims_now('tok')
said = buf.getvalue()
r['said_lines'] = [l for l in said.split(chr(10)) if 'held longer' in l]
print('PROBE' + json.dumps(r))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((run.stdout || '') + (run.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

assert.ok(c.ledger_count > 100, 'the ledger reader found almost nothing: ' + c.ledger_count);
assert.ok(c.ledger_missing_local.length <= 1, 'the reader missed rows the tree\'s own ledger carries: ' + JSON.stringify(c.ledger_missing_local));
assert.equal(c.has_own_row, true, 'the ledger reader did not find 13718, which the ledger carries');
// The branch set is read from origin with ls-remote, so it may legitimately be empty (every round branch deleted). What must
// hold is that whatever it returns is a set of round numbers, and that the sentence says so when it could not be read.
assert.equal(typeof c.branch_count, 'number', 'the branch reader did not answer with a count');
assert.equal(c.branches_are_numbers, true, 'the branch reader returned something that is not a round number');
assert.match(c.caveat, /could not be read from origin/, 'the sentence does not say when it had no branch set: ' + c.caveat);
assert.doesNotMatch(c.sentence, /could not be read from origin/, 'the sentence claims a missing branch set when it had one: ' + c.sentence);

assert.deepEqual(c.kinds, [['13600', 'abandoned'], ['13702', 'landed'], ['55555', 'landed'], ['99999', 'never-staged']],
  'the classifier did not name each claim for what it is: ' + JSON.stringify(c.kinds));
assert.equal(c.empty, null, 'an empty claim set still printed a line: ' + c.empty);
assert.deepEqual(c.no_context, [['99999', 'never-staged']], 'the classifier needs its sets to answer: ' + JSON.stringify(c.no_context));
assert.match(c.sentence, /2 landed and the ref was never dropped/, 'the sentence does not name the landed case: ' + c.sentence);
assert.match(c.sentence, /1 have a branch on origin and no ledger row/, 'the sentence does not name the abandoned case: ' + c.sentence);
assert.match(c.sentence, /1 were never staged/, 'the sentence does not name the never-staged case: ' + c.sentence);
assert.match(c.sentence, /--break-claim/, 'the sentence does not say how a claim is broken: ' + c.sentence);
assert.doesNotMatch(c.sentence, /never landed/, 'the sentence still says "never landed" for every claim: ' + c.sentence);

assert.equal(c.said_lines.length, 1, 'the line was printed ' + c.said_lines.length + ' time(s), not once');
assert.match(c.said_lines[0], /landed and the ref was never dropped/, 'the caller did not name the landed claim: ' + c.said_lines[0]);
assert.match(c.said_lines[0], /have a branch on origin and no ledger row/, 'the caller did not name the abandoned claim: ' + c.said_lines[0]);
assert.match(c.said_lines[0], /never staged/, 'the caller did not name the never-staged claim: ' + c.said_lines[0]);

console.log('PASS an old claim is named landed, abandoned or never-staged, the sets are read from git, and the landing prints it once');
