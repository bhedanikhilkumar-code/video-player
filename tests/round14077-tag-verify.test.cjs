#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 14077 (w4), tooling: the landing asks GitHub whether its tag is verified, and says what came back.
//
// main's find, from the audit: v77.3 read unknown_key on GitHub while the local check said good, v77.2 was unsigned, v77.1 was
// valid. This drives land.tag_verification with a stubbed api on real annotated tags: verified, not verified with a reason, a
// GitHub answer with no verification block, and an unreadable tag. The ACCEPT case is the verified one.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, subprocess, sys, tempfile

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

def repo():
    d = tempfile.mkdtemp(prefix='round-tagverify-')
    subprocess.run(['git', 'init', '-q', d], capture_output=True, text=True)
    for k, v in (('user.email', 'g@example.invalid'), ('user.name', 'g')):
        subprocess.run(['git', 'config', k, v], cwd=d, capture_output=True, text=True)
    open(os.path.join(d, 'a.txt'), 'w').write('a\n')
    subprocess.run(['git', 'add', '-A'], cwd=d, capture_output=True, text=True)
    subprocess.run(['git', 'commit', '-qm', 'base'], cwd=d, capture_output=True, text=True)
    subprocess.run(['git', 'tag', '-a', 'v77.1', '-m', 'tag'], cwd=d, capture_output=True, text=True)
    return d

def with_api(answer):
    def fake(method, path, body=None, tok=None, quiet=False):
        if callable(answer):
            return answer(method, path)
        return answer
    land.api = fake

out = {'has_helper': hasattr(land, 'tag_verification')}
if out['has_helper']:
    d = repo()
    with_api({'verification': {'verified': True, 'reason': 'valid'}})
    out['verified'] = land.tag_verification('tok', 'v77.1', d)

    with_api({'verification': {'verified': False, 'reason': 'unknown_key'}})
    out['unknown_key'] = land.tag_verification('tok', 'v77.1', d)

    with_api({})
    out['no_block'] = land.tag_verification('tok', 'v77.1', d)

    def boom(method, path):
        raise RuntimeError('http 500')
    with_api(boom)
    out['unreadable'] = land.tag_verification('tok', 'v77.1', d)

    with_api({'verification': {'verified': True, 'reason': 'valid'}})
    out['missing_tag'] = land.tag_verification('tok', 'v99.9', d)
    subprocess.run(['rm', '-rf', d])
else:
    out.update({'verified': None, 'unknown_key': None, 'no_block': None, 'unreadable': None, 'missing_tag': None})
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the tag verification could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a verified tag answers true with its reason', () => {
  assert.equal(r.has_helper, true, 'the landing never asks GitHub about its tag');
  assert.deepEqual(r.verified, [true, 'valid'], 'it answered ' + JSON.stringify(r.verified));
});

check('an unknown_key tag answers false with the reason GitHub gave', () => {
  assert.deepEqual(r.unknown_key, [false, 'unknown_key'], 'it answered ' + JSON.stringify(r.unknown_key));
});

check('an answer with no verification block is not read as verified', () => {
  assert.equal(r.no_block[0], null, 'it answered ' + JSON.stringify(r.no_block));
  assert.match(String(r.no_block[1]), /verification/, 'the reason does not say what was missing: ' + JSON.stringify(r.no_block));
});

check('a tag GitHub cannot be asked about is not read as verified', () => {
  assert.equal(r.unreadable[0], null, 'it answered ' + JSON.stringify(r.unreadable));
});

check('a tag that is not in the tree is not read as verified', () => {
  assert.equal(r.missing_tag[0], null, 'it answered ' + JSON.stringify(r.missing_tag));
  assert.match(String(r.missing_tag[1]), /locally/, 'the reason does not say the tag was unreadable here: ' + JSON.stringify(r.missing_tag));
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
