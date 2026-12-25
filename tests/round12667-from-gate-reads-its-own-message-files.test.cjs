// The second half of a split landing must not die on an argument the first half already took.
//
// Round N (worker 4), from main and three lanes in one night: --gate-only writes a report carrying the base, the tree hash,
// the files, the patch and the three message files, and the abort text tells a lane to finish with --from-gate alone. The
// finish call adopted the file list, the patch, the branch and the base - and not the message, title and body files. It then
// reached the round-number check with no --title-file and died with "expected str, bytes or os.PathLike object, not
// NoneType", after the lock was taken and after the round's own test had run: the work was done and the landing died on an
// argument it had already given.
//
// This drives the adoption decision itself (adopt_gate_report), which is where the fix lives, so it needs no network. The
// cases that must stay strict are here too: a call naming a file the gate never saw is still refused.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = `
import json, sys, types, importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

report = {'base': 'b' * 40, 'files': ['index.html', 'scripts/land.py'], 'delete': [], 'patch': ['scripts/patch-1.py'],
          'test': ['tests/x.test.cjs'], 'branch': 'w4/probe', 'message_file': '/tmp/m.txt', 'title_file': '/tmp/t.txt',
          'body_file': '/tmp/b.txt'}

def ns(**kw):
    base = dict(files=None, delete=None, patch=None, test=None, branch=None, base=None,
                message_file=None, title_file=None, body_file=None)
    base.update(kw)
    return types.SimpleNamespace(**base)

refused = []
real_stop = m.stop
m.stop = lambda code, msg, extra=None: (_ for _ in ()).throw(SystemExit(msg))

out = {}
args = ns()
took = m.adopt_gate_report(args, report)
out['took'] = took
out['after'] = {k: getattr(args, k) for k in ('message_file', 'title_file', 'body_file', 'branch', 'base', 'files')}

# a call that names a file the gate never saw is still refused
try:
    m.adopt_gate_report(ns(files=['docs/other.md']), report)
    out['unseen'] = 'not refused'
except SystemExit as e:
    out['unseen'] = str(e)

# a report with no files is still refused
try:
    m.adopt_gate_report(ns(), {'base': 'b' * 40})
    out['empty'] = 'not refused'
except SystemExit as e:
    out['empty'] = str(e)

m.stop = real_stop
print(json.dumps(out))
`;
const out = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

for (const key of ['message_file', 'title_file', 'body_file']) {
  assert.equal(out.after[key], reportValue(key),
    '--from-gate took --' + key.replace('_', '-') + ' from the report, so the finish call does not retype it: ' + JSON.stringify(out.after));
}
assert.equal(out.after.branch, 'w4/probe', 'and the branch with it: ' + JSON.stringify(out.after));
assert.ok(out.took.includes('title_file') && out.took.includes('message_file') && out.took.includes('body_file'),
  'the output says which arguments came from the report: ' + JSON.stringify(out.took));
assert.match(out.unseen, /gated a different round|gate saw a different/, 'a file the gate never saw is still refused: ' + out.unseen);
assert.match(out.empty, /names no files/, 'a report with no files is still refused: ' + out.empty);

function reportValue(key) {
  return { message_file: '/tmp/m.txt', title_file: '/tmp/t.txt', body_file: '/tmp/b.txt' }[key];
}

console.log('PASS a --from-gate call with no message files lands on the report\'s, and a file the gate never saw is still refused');
