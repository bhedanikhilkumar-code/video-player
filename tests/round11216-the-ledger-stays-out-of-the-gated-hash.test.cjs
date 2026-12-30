// Round 11216 (worker 4, from w19's report). A split landing could not finish: --gate-only then --from-gate refused with
// "the tree changed since the gate passed" because rounds/NUMBERS.md had moved between the two calls. The desk writes the
// round's line itself, and where that write lands differs - a bundle round's --prep resets the tree and wipes a line
// written before it, and the finish call writes it again before it recomputes the hash. So the ledger is out of the gated
// hash: the bytes the gate approves are the round's own files, and the line travels with the landing through
// carry_ledger_row() whatever the tree looked like when the gate ran.
//
// Driven against a real temporary git repository, because the question is what git answers: a stub would prove the branch
// this test took, not that `git diff HEAD -- . :(exclude)rounds/NUMBERS.md` leaves the ledger out. The second case is the
// one that keeps the first honest - a hash that ignored everything would pass it too.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

const py = (body) => {
  const script = `
import sys, json, os, subprocess, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'gatedhash-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

const repo = `
repo = tempfile.mkdtemp(prefix='gatedhash-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=repo, capture_output=True, text=True, check=True)
git('init', '-q')
git('config', 'user.email', 't@example.com')
git('config', 'user.name', 't')
os.makedirs(os.path.join(repo, 'rounds'))
os.makedirs(os.path.join(repo, 'scripts'))
open(os.path.join(repo, 'rounds/NUMBERS.md'), 'w').write('# Round numbers\\n\\n| number | lane | date | round |\\n| --- | --- | --- | --- |\\n| 1 | w1 | 2026-01-01 | one |\\n')
open(os.path.join(repo, 'scripts/land.py'), 'w').write('# the desk\\n')
git('add', '-A')
git('commit', '-q', '-m', 'base')
`;

const ledgerOnly = py(`
import tempfile
${repo}
before = m.tree_hash(repo)
with open(os.path.join(repo, 'rounds/NUMBERS.md'), 'a') as fh:
    fh.write('| 2 | w4 | 2026-01-02 | two |\\\\n')
after = m.tree_hash(repo)
print(json.dumps({'same': before == after, 'before': before[:12], 'after': after[:12]}))
`);
assert.equal(ledgerOnly.same, true,
  'a ledger line written between the gate and the finish does not change the gated hash: ' + JSON.stringify(ledgerOnly));

const otherFile = py(`
import tempfile
${repo}
before = m.tree_hash(repo)
with open(os.path.join(repo, 'scripts/land.py'), 'a') as fh:
    fh.write('# a change to a file the round commits\\n')
after = m.tree_hash(repo)
print(json.dumps({'differs': before != after}))
`);
assert.equal(otherFile.differs, true,
  'and a change to any file the round does commit still changes it, so the hash still means something: ' +
  JSON.stringify(otherFile));

const both = py(`
import tempfile
${repo}
before = m.tree_hash(repo)
with open(os.path.join(repo, 'rounds/NUMBERS.md'), 'a') as fh:
    fh.write('| 2 | w4 | 2026-01-02 | two |\\\\n')
with open(os.path.join(repo, 'scripts/land.py'), 'a') as fh:
    fh.write('# a change\\n')
print(json.dumps({'differs': m.tree_hash(repo) != before}))
`);
assert.equal(both.differs, true,
  'a round that moves the ledger and a real file is still refused when the real file moves: ' + JSON.stringify(both));

// The same class of noise, from the same night: the desk imports itself, python writes scripts/__pycache__ next to the
// source, and the untracked walk counted it - so the gate's hash and the finish's hash disagreed with nothing in between
// having changed. Nobody commits a bytecode cache, so it is excluded with the ledger.
const cache = py(`
import tempfile
${repo}
before = m.tree_hash(repo)
os.makedirs(os.path.join(repo, 'scripts/__pycache__'), exist_ok=True)
open(os.path.join(repo, 'scripts/__pycache__/land.cpython-312.pyc'), 'wb').write(b'\\x00bytecode')
print(json.dumps({'same': m.tree_hash(repo) == before}))
`);
assert.equal(cache.same, true,
  'a bytecode cache python writes during the call does not change the gated hash: ' + JSON.stringify(cache));

console.log('round11216: the ledger is out of the gated hash, and every other file still counts');
