#!/usr/bin/env node
// GUARD-BUDGET: 25
// Round 13998 (w4), tooling: the allocator reads the claim refs on origin, and a new claim ref is pushed before the round is built.
//
// Tonight's third clash: --number offered 13994 and 13995 while lane "queue" held both refs on the remote, because the allocator read
// a local cache. This drives the real helpers against a real bare repository as origin - the numbers come back from the refs that are
// there - and drives number_sentence itself with the remote claim stubbed, to see it skip a number the cache did not know about.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def sh(*a, cwd=None):
    return subprocess.run(list(a), cwd=cwd, capture_output=True, text=True)

out = {'has_remote': hasattr(land, 'remote_claim_numbers'), 'has_push': hasattr(land, 'push_claim_ref')}

d = tempfile.mkdtemp(prefix='round-claims-')
bare = os.path.join(d, 'origin.git')
work = os.path.join(d, 'work')
sh('git', 'init', '-q', '--bare', bare)
sh('git', 'init', '-q', work)
for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
    sh('git', 'config', k, v, cwd=work)
open(os.path.join(work, 'f.txt'), 'w').write('x\n')
sh('git', 'add', '-A', cwd=work); sh('git', 'commit', '-qm', 'base', cwd=work)
sh('git', 'remote', 'add', 'origin', bare, cwd=work)
sh('git', 'push', '-q', 'origin', 'HEAD:refs/heads/main', cwd=work)
for n in ('13994', '13995'):
    sh('git', 'push', '-q', 'origin', 'HEAD:refs/claims/' + n, cwd=work)

if out['has_remote']:
    out['remote'] = sorted(land.remote_claim_numbers(work))
else:
    out['remote'] = None

if out['has_push']:
    sh('git', 'update-ref', 'refs/claims/14001', 'HEAD', cwd=work)
    out['pushed'] = land.push_claim_ref(work, '14001')
    out['on_origin'] = 'refs/claims/14001' in (sh('git', 'ls-remote', bare).stdout or '')
else:
    out['pushed'], out['on_origin'] = None, None

# the allocator itself: a remote claim the local cache does not have must be skipped
said = ''
if hasattr(land, 'remote_claim_numbers'):
    land.git_fetch = lambda *a, **k: None
    land.highest_round = lambda root: 13993
    land.ledger_numbers_at = lambda root: set()
    land.claims_now = lambda tok: {}
    land.remote_claim_numbers = lambda root: {'13994'}
    land.claim_number = lambda tok, n, lane, why, quiet=False, race_ok=False: None
    said = land.number_sentence('/tmp', 'tok', 'w4')
out['first'] = next((l.strip() for l in said.splitlines() if l.strip().isdigit()), '')
out['said'] = said
subprocess.run(['rm', '-rf', d])
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 90000 });
if (run.status !== 0) {
  console.log('FAIL the allocator could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('the numbers with a claim ref on origin are read from the refs', () => {
  assert.deepEqual(r.remote, ['13994', '13995'], 'it answered ' + JSON.stringify(r.remote));
});

check('a new claim ref is pushed before the round is built', () => {
  assert.equal(r.pushed, true, 'the push reported failure');
  assert.equal(r.on_origin, true, 'the ref is not on origin after the push');
});

check('the allocator skips a number the remote has and the cache does not', () => {
  assert.equal(r.first, '13995', 'it offered ' + r.first + ' while 13994 had a claim ref on origin');
  assert.match(r.said, /claim ref on origin/, 'the sentence does not say why 13994 was skipped');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
