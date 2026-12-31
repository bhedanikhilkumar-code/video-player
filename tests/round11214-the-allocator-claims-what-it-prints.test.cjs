// Round 11214 (worker 4, from main). Three things about the number allocator, each one a collision that happened:
//
// 1. It said lanes take the next even number and then handed out top + 2, which is odd whenever the top is odd, so the
//    sentence and the arithmetic disagreed. Block allocation is dead, so the rule is gone: the number is the next one
//    the ledger and the claims leave free, and this guard hands out an odd number to prove no even rule survives.
// 2. It read rounds/NUMBERS.md out of the worktree, so a clone one fetch behind gave a number the tip already had. The
//    ledger is read from origin/main now, and the case below is driven with a fake git so it proves the ref it reads.
// 3. A number picked and not claimed was invisible, and w16 was offered 11212 while w19 had it staged. Picking claims
//    now: the ref is created before the number is printed, and a claim that cannot be made prints no number at all.
//
// Driven against a stand-in API and a stand-in git, the way round11144 and 8585 drive the desk: no test here touches the
// repository's real refs, and nothing here needs the network.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, io, types, contextlib, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
calls = []
refs = []
${body}
`;
  // Written to a file rather than passed with -c: the bodies carry quotes, newlines and dict literals, and -c mangles
  // them in ways that show up as an empty stdout rather than as a message.
  const file = path.join(os.tmpdir(), 'alloc-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// A stand-in for the desk's API. CLAIMED is the set of numbers another lane holds; a create for one of them answers the
// way GitHub does, 422, which is the case that must print no number.
const API = `
CLAIMED = set()
def fake_api(method, p, body=None, tok=None):
    calls.append((method, p))
    if '/matching-refs/' in p:
        return [{'ref': 'refs/claims/%s' % n, 'object': {'sha': 'aa' + n}} for n in sorted(CLAIMED)]
    if '/git/commits/' in p and '/commits/main-sha' not in p:
        number = p.rsplit('/', 1)[-1][2:]
        return {'message': 'number %s claimed 2026-12-17T10:00:00Z by w19 - staged work' % number,
                'committer': {'date': '2026-12-17T10:00:00Z'}}
    if p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        taken = body['ref'].rsplit('/', 1)[-1]
        if taken in CLAIMED:
            raise urllib.error.HTTPError(p, 422, 'Reference already exists', {}, io.BytesIO(b''))
        refs.append(taken)
        return {}
    if method == 'DELETE':
        return {}
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
`;

// 1. No even-number rule: the top is even and the next free number is the odd one after it, alone on the first line.
const odd = py(API + `
m.highest_round = lambda root, git=None: 10168
m.ledger_numbers_at = lambda root, ref='origin/main': set()
said = m.number_sentence('.', 'tok', 'w4')
print(json.dumps({'first': said.split(chr(10))[0], 'said': said, 'claimed': refs}))
`);
assert.equal(odd.first, '10169', 'the next free number is handed out even when it is odd: ' + odd.said);
assert.ok(/^\d+$/.test(odd.first), 'the first line is the number alone, so a lane can pipe it: ' + JSON.stringify(odd.first));
assert.deepEqual(odd.claimed, ['10169'], 'and the number it printed is claimed before it printed it: ' + JSON.stringify(odd.claimed));

// 2. A number another lane holds is skipped by name, and the next one is claimed instead.
const skip = py(API + `
CLAIMED.update({'10169', '10170'})
m.highest_round = lambda root, git=None: 10168
m.ledger_numbers_at = lambda root, ref='origin/main': set()
said = m.number_sentence('.', 'tok', 'w4')
print(json.dumps({'first': said.split(chr(10))[0], 'said': said, 'claimed': refs}))
`);
assert.equal(skip.first, '10171', 'two claimed numbers are skipped: ' + skip.said);
assert.match(skip.said, /skipped 10169 is claimed by w19/, 'and the first skip names its holder: ' + skip.said);
assert.match(skip.said, /skipped 10170 is claimed by w19/, 'and so does the second: ' + skip.said);
assert.deepEqual(skip.claimed, ['10171'], 'and only the free number is claimed: ' + JSON.stringify(skip.claimed));

// 3. The ledger comes from origin/main, not from this worktree: the fake git answers with a ledger that carries 10169,
//    and the worktree's own copy is not consulted at all.
const ledger = py(API + `
real_run = m.subprocess.run
def fake_run(cmd, *a, **kw):
    if isinstance(cmd, list) and cmd[:3] == ['git', 'show', 'origin/main:rounds/NUMBERS.md']:
        return types.SimpleNamespace(returncode=0, stdout='| 10169 | w3 | 2026-12-17 | a landed round |\\n', stderr='')
    if isinstance(cmd, list) and cmd[:2] == ['git', 'fetch']:
        return types.SimpleNamespace(returncode=0, stdout='', stderr='')
    return real_run(cmd, *a, **kw)
m.subprocess.run = fake_run
m.highest_round = lambda root, git=None: 10168
said = m.number_sentence('.', 'tok', 'w4')
print(json.dumps({'first': said.split(chr(10))[0], 'said': said, 'claimed': refs}))
`);
assert.equal(ledger.first, '10170', 'a number the tip has landed is skipped even when the worktree has not seen it: ' + ledger.said);
assert.match(ledger.said, /skipped 10169 is already in rounds\/NUMBERS\.md on main/, 'and says it read the tip: ' + ledger.said);

// 4. A claim that cannot be created prints no number. This is the failure path: the number must not reach a lane's
//    script through a pipe when the ref the whole allocation rests on was never made. The race is staged the way it
//    happens: the read of the claims happens first and sees nothing, and by the time the create runs another lane holds
//    the number, so GitHub answers 422.
const lost = py(`
seen = []
def fake_api(method, p, body=None, tok=None):
    calls.append((method, p))
    if '/matching-refs/' in p:
        seen.append(p)
        if len(seen) == 1:
            return []
        return [{'ref': 'refs/claims/10170', 'object': {'sha': 'aa10170'}}]
    if '/git/commits/' in p and '/commits/main-sha' not in p:
        return {'message': 'number 10170 claimed 2026-12-17T10:00:00Z by w19 - staged work',
                'committer': {'date': '2026-12-17T10:00:00Z'}}
    if p.endswith('/git/ref/heads/main'):
        return {'object': {'sha': 'main-sha'}}
    if p.endswith('/commits/main-sha'):
        return {'commit': {'tree': {'sha': 'tree-sha'}}}
    if method == 'POST' and p.endswith('/git/commits'):
        return {'sha': 'claim-sha'}
    if method == 'POST' and p.endswith('/git/refs'):
        raise urllib.error.HTTPError(p, 422, 'Reference already exists', {}, io.BytesIO(b''))
    raise urllib.error.HTTPError(p, 404, 'Not Found', {}, io.BytesIO(b''))
m.api = fake_api
m.highest_round = lambda root, git=None: 10168
m.ledger_numbers_at = lambda root, ref='origin/main': set()
out = {}
try:
    with contextlib.redirect_stdout(io.StringIO()) as buf:
        m.number_sentence('.', 'tok', 'w4')
    out['stopped'] = False
    out['said'] = buf.getvalue()
except SystemExit as e:
    out['stopped'] = True
    out['code'] = e.code
    out['said'] = ''
print(json.dumps(out))
`);
assert.equal(lost.stopped, true, 'a claim taken between the read and the create stops the call: ' + JSON.stringify(lost));
assert.equal(lost.said, '', 'and nothing was printed to stdout, so no number reaches a pipe: ' + JSON.stringify(lost.said));

console.log('round11214: the allocator claims what it prints, reads the tip, and hands out the next free number');
