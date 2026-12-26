// Round 13704 (w4): a leaked claim is reported once, and the tool never deletes one.
//
// Main's 11:48 sweep deleted every claim ref with no ledger row, and a lane whose claim vanished simply re-claims - so a sweep
// can take a number a landing is still using. This round reports a claim held past two hours with nothing landed behind it, once
// per process, on stderr, and names the command a lane uses to break its own. This drives claims_now() - the real entry path,
// with the API stubbed - not just the pure function.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const probe = `
import contextlib, datetime, importlib.util, io, json, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

r = {}
claims = {
    '100': {'age': 9000, 'message': 'number 100 claimed 2026-12-23T18:00:00Z by w4 - old', 'unknown': False},
    '200': {'age': 60, 'message': 'Round 200 (w4): fresh', 'unknown': False},
    '300': {'age': None, 'message': '', 'unknown': True},
    '400': {'age': 7200, 'message': 'number 400 claimed 2026-12-23T18:40:00Z by w9 - at the bound', 'unknown': False},
}
r['leaks'] = [l['number'] for l in m.claim_leaks(claims)]
r['sentence'] = m.claim_leak_sentence(m.claim_leaks(claims))
r['empty'] = m.claim_leak_sentence(m.claim_leaks({}))
r['empty_leaks'] = m.claim_leaks({})
before = json.dumps(claims, sort_keys=True)
def _no_api(*a, **k):
    raise AssertionError('claim_leaks called the API')
saved_api = m.api
m.api = _no_api
m.claim_leaks(claims)
m.api = saved_api
r['unchanged'] = json.dumps(claims, sort_keys=True) == before

refs = [{'ref': 'refs/claims/100', 'object': {'sha': 'aaa'}},
        {'ref': 'refs/claims/200', 'object': {'sha': 'bbb'}}]
ages = {'aaa': 9000, 'bbb': 60}
now_dt = datetime.datetime.now(datetime.timezone.utc)
def fake_api(method, path, tok=None, **kw):
    if 'matching-refs' in path:
        return refs
    if 'git/commits/' in path:
        sha = path.rsplit('/', 1)[-1]
        when = now_dt - datetime.timedelta(seconds=ages[sha])
        return {'message': 'number %s claimed 2026-12-23T20:00:00Z by w4 - a claim' % ('100' if sha == 'aaa' else '200'),
                'committer': {'date': when.strftime('%Y-%m-%dT%H:%M:%SZ')}}
    return {}
m.api = fake_api
m.claim_message = lambda sha: None
m.claim_message_remember = lambda sha, info: None
m._claim_api_is_real = lambda: False
m.claim_cache_file = lambda: '/tmp/claim-cache-unused.json'
m._CLAIM_LEAK_SAID = False
buf = io.StringIO()
with contextlib.redirect_stderr(buf):
    got1 = m.claims_now('tok')
    got2 = m.claims_now('tok')
said = buf.getvalue()
r['caller_numbers'] = sorted(got1)
r['said'] = said
r['said_lines'] = [l for l in said.split(chr(10)) if 'look leaked' in l]
print('PROBE' + json.dumps(r))
`;
const run = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (run.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((run.stdout || '') + (run.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

assert.deepEqual(c.leaks, ['100', '400'], 'the wrong claims were called leaked: ' + JSON.stringify(c.leaks));
assert.equal(c.empty, null, 'an empty claim set still printed a leak sentence: ' + c.empty);
assert.deepEqual(c.empty_leaks, [], 'an empty claim set produced leaks');
assert.match(c.sentence, /look leaked/, 'the sentence does not say what it found: ' + c.sentence);
assert.match(c.sentence, /100 \(w4, held 2\.5 h\)/, 'the sentence does not name the claim and its age: ' + c.sentence);
assert.match(c.sentence, /--break-claim/, 'the sentence does not say how a claim is broken: ' + c.sentence);
assert.match(c.sentence, /Nothing is deleted here/, 'the sentence does not say the tool deletes nothing: ' + c.sentence);
assert.equal(c.unchanged, true, 'claim_leaks changed the claims it was given');
assert.deepEqual(c.caller_numbers, ['100', '200'], 'claims_now did not read both claims: ' + JSON.stringify(c.caller_numbers));
assert.equal(c.said_lines.length, 1, 'the leak line was printed ' + c.said_lines.length + ' time(s), not once');
assert.match(c.said_lines[0], /100 \(w4/, 'the leak line does not name the old claim: ' + c.said_lines[0]);
assert.doesNotMatch(c.said_lines[0], /200 \(/, 'the leak line named a fresh claim: ' + c.said_lines[0]);

console.log('PASS a claim past two hours is named once with its lane and age, a fresh claim and an unreadable one are not, ' +
  'nothing is deleted, and the caller says it once per process');
