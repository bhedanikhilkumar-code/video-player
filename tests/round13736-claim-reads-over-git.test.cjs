// Round 13736 (w4): the claim reads go over git, and REST is the fallback rather than the path.
//
// From main, on the budget: a landing made 156 REST calls, 78 of them one commit read per claim ref, and 10 the same ref LIST
// asked for ten times. Both are free over git. This drives the real entry path - claims_now() - in a clone whose origin is a
// local bare repository with claim refs, with api replaced by a counter, and asserts three things: nothing goes over REST when
// git can answer, a claim ref that appears after the first read is seen on the next one, and when origin cannot be reached the
// REST path is used and the cached messages still answer. On the base the first of those is red, because every read is REST.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

function git(cwd, args) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' failed in ' + cwd + ': ' + (r.stderr || '') + (r.stdout || ''));
  return (r.stdout || '').trim();
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-claimread-'));
const bare = path.join(dir, 'origin.git');
const work = path.join(dir, 'work');
git(dir, ['init', '-q', '--bare', bare]);
git(dir, ['clone', '-q', bare, work]);
fs.writeFileSync(path.join(work, 'a.txt'), 'a\n');
git(work, ['add', 'a.txt']);
git(work, ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'base']);
git(work, ['push', '-q', 'origin', 'HEAD:main']);

// Two claims, each a commit whose message is the claim's own - that is the message claims_now reports.
function claim(n, lane) {
  fs.writeFileSync(path.join(work, 'claim-' + n + '.txt'), String(n) + '\n');
  git(work, ['add', 'claim-' + n + '.txt']);
  git(work, ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'number ' + n + ' claimed 2026-12-23 by lane ' + lane]);
  git(work, ['push', '-q', 'origin', 'HEAD:refs/claims/' + n]);
}
claim(101, 'w9');
claim(102, 'w9');

const cache = path.join(dir, 'claims.json');
const probe = (extra) => `
import contextlib, importlib.util, io, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
calls = []
REST = {'refs/claims/101': None, 'refs/claims/102': None}
def fake_api(method, path, body=None, tok=None, quiet=False):
    calls.append(method + ' ' + path)
    if 'matching-refs' in path:
        out = []
        for ref, sha in REST.items():
            if sha:
                out.append({'ref': ref, 'object': {'sha': sha}})
        return out
    if '/git/commits/' in path:
        sha = path.rsplit('/', 1)[-1]
        for ref, held in REST.items():
            if held == sha:
                return {'message': 'number ' + ref.rsplit('/', 1)[-1] + ' claimed from REST by lane w9',
                        'committer': {'date': '2026-12-23T00:00:00Z'}}
    return {}
m.api = fake_api
m.api.__module__ = m.__name__
m.api.__name__ = 'api'
def read():
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        got = m.claims_now('tok')
    return got
r = {}
r['first'] = read()
r['calls_after_first'] = list(calls)
${extra || ''}
print('PROBE' + json.dumps(r))
`;

function runProbe(extra, env) {
  const p = spawnSync('python3', ['-c', probe(extra)], {
    cwd: work, encoding: 'utf8', env: Object.assign({}, process.env, { VP_CLAIM_CACHE: cache }, env || {}),
  });
  const line = (p.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
  assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
  return JSON.parse(line.slice(5));
}

// 1. git serves both the ref LIST and the messages: no REST at all, and the message is the fixture's own.
const a = runProbe();
assert.equal(a.calls_after_first.length, 0, 'the first read went to REST with a reachable origin: ' + JSON.stringify(a.calls_after_first));
assert.deepEqual(Object.keys(a.first).sort(), ['101', '102'], 'the claims were not read: ' + JSON.stringify(Object.keys(a.first)));
assert.match((a.first['101'] || {}).message || '', /number 101 claimed 2026-12-23 by lane w9/,
  'the message did not come from the claim commit: ' + JSON.stringify(a.first['101']));

// 2. Freshness: a claim ref created after the first read is seen on the next one, still without REST.
claim(103, 'w11');
const b = runProbe("r['second'] = read(); r['calls_after_second'] = list(calls)", {});
assert.equal(b.calls_after_second.length, 0, 'the second read went to REST: ' + JSON.stringify(b.calls_after_second));
assert.ok(Object.keys(b.second).includes('103'), 'a claim created after the first read was not seen: ' + JSON.stringify(Object.keys(b.second)));

// 3. The accept case: origin unreachable, so the REST path is taken and the cached messages still answer.
// The claim refs live on origin, not in the work clone: read their shas where they are.
const shas = { 'refs/claims/101': git(bare, ['rev-parse', 'refs/claims/101']), 'refs/claims/102': git(bare, ['rev-parse', 'refs/claims/102']) };
fs.writeFileSync(cache, JSON.stringify({
  [shas['refs/claims/101']]: { message: 'number 101 claimed 2026-12-23 by lane w9', date: '2026-12-23T00:00:00Z' },
  [shas['refs/claims/102']]: { message: 'number 102 claimed 2026-12-23 by lane w9', date: '2026-12-23T00:00:00Z' },
}));
git(work, ['remote', 'set-url', 'origin', path.join(dir, 'gone.git')]);
const c = runProbe("REST['refs/claims/101'] = " + JSON.stringify(shas['refs/claims/101']) +
  "\nREST['refs/claims/102'] = " + JSON.stringify(shas['refs/claims/102']) +
  "\nr['fallback'] = read(); r['calls_after_fallback'] = list(calls)");
assert.ok(c.calls_after_fallback.some((x) => x.includes('matching-refs')),
  'an unreachable origin did not fall back to the REST ref list: ' + JSON.stringify(c.calls_after_fallback));
assert.ok(Object.keys(c.fallback).includes('101'), 'the fallback lost the claims: ' + JSON.stringify(Object.keys(c.fallback)));
assert.match((c.fallback['101'] || {}).message || '', /number 101/, 'the fallback lost the cached message: ' + JSON.stringify(c.fallback['101']));

// 4. The namespace the fetch used is not left behind in the tree.
const stray = spawnSync('git', ['for-each-ref', '--format=%(refname)', 'refs/vp/claims/'], { cwd: work, encoding: 'utf8' });
assert.equal((stray.stdout || '').trim(), '', 'the claim fetch left refs behind: ' + (stray.stdout || ''));

console.log('PASS claims are read over git with no REST, a new claim ref is seen on the next read, an unreachable origin falls '
  + 'back to REST with the cached messages, and the fetch leaves no refs behind');
