// GUARD-BUDGET: 30 s
// Round 16747 (w4): the re-apply path writes the base version back without crashing.
//
// w11's traceback, from the fleet: main() -> run_reapply() -> tooling_keeps_the_base_version(root, args.base) -> NameError: name
// 'args' is not defined. run_reapply(cmd, root, env, budget, files) never had args, so every landing that took the --reapply path
// crashed after its script had already run - 40 s of guard work, then no commit and no merge. The write-back reads the tree's own
// HEAD now, which is the base a re-apply stands on, so the caller needs no base at all.
//
// This drives run_reapply itself, on a repository of its own: the script runs and writes a number of its own, the base version is
// written back from the commit the tree stands on, and the call returns a plan instead of raising.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const driver = `
import json, os, subprocess, sys, tempfile
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

d = tempfile.mkdtemp(prefix='reapply-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=d, capture_output=True, text=True)
git('init', '-q', '.')
git('config', 'user.email', 'g@e.invalid')
git('config', 'user.name', 'g')
open(os.path.join(d, 'package.json'), 'w').write('{"name": "vp", "version": "514.0.0"}\\n')
open(os.path.join(d, 'docs-probe.md'), 'w').write('# probe\\n')
git('add', '-A')
git('commit', '-qm', 'base')
head = git('rev-parse', 'HEAD').stdout.strip()

land._TOOLING = True
probe = [
    'cat > package.json <<EOF2',
    '{"name": "vp", "version": "900.1.0"}',
    'EOF2',
    'echo "base ' + head + '"',
    'echo "files docs-probe.md"',
    'echo "delete"',
    '',
]
open(os.path.join(d, 'probe.sh'), 'w').write(chr(10).join(probe))

out = {'raised': None}
try:
    plan, secs, err = land.run_reapply('sh probe.sh', d, dict(os.environ), 60, ['docs-probe.md'])
    out['error'] = err
    out['plan_base'] = (plan or {}).get('base')
except Exception as e:
    out['raised'] = '%s: %s' % (type(e).__name__, e)
out['carried'] = open(os.path.join(d, 'package.json')).read()
print('RESULT ' + json.dumps(out))
`;
const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report what the re-apply did: ' + out.slice(-500));
const v = JSON.parse(m[1]);
assert.equal(v.raised, null,
  'the re-apply path must not raise: every landing that takes it crashed after its script had run, which blocked the whole '
  + 'fleet - got ' + v.raised);
assert.equal(v.error, null, 'the re-apply script succeeded, so the call reports no error: ' + v.error);
assert.ok(String(v.carried).includes('514.0.0') && !String(v.carried).includes('900.1.0'),
  'and the base version is written back from the commit the tree stands on: ' + String(v.carried).replace(/\n/g, ' '));
console.log('ok - the re-apply path writes the base version back and returns instead of crashing');
