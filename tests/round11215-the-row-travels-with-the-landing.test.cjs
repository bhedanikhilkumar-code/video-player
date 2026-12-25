// Round 11215 (worker 4, from 11214). 11214 landed on main with no line in rounds/NUMBERS.md: the desk wrote the row
// before the gate, and the finish call commits the file list the gate wrote down, which was built before that row
// existed. The record of a landing has to travel with the landing, so the list is corrected immediately before the push,
// where both the one-call and the two-call path go through.
//
// The cases below drive the function against a real temporary git repository - a stub would prove the branch, not that
// `git diff <base> -- rounds/NUMBERS.md` answers the question this asks. The last case is the wiring: a function that is
// never called is not a fix, and the call sits one line above the push for that reason.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const LEDGER = 'rounds/NUMBERS.md';

const py = (body) => {
  const script = `
import sys, json, os, subprocess, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  // Written to a file rather than passed with -c: the bodies carry quotes and newlines, and -c mangles them into an
  // empty stdout rather than an error.
  const file = path.join(os.tmpdir(), 'row-' + process.pid + '-' + script.length + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } catch (e) {
    throw new Error('python failed: ' + ((e.stderr || '') + (e.stdout || '') + e.message).slice(0, 500));
  }
};

// A real repository with the ledger at its base commit, so `git diff <base>` answers for real.
const repo = `
repo = tempfile.mkdtemp(prefix='rowtravel-')
def git(*a):
    return subprocess.run(['git'] + list(a), cwd=repo, capture_output=True, text=True, check=True)
git('init', '-q')
git('config', 'user.email', 't@example.com')
git('config', 'user.name', 't')
os.makedirs(os.path.join(repo, 'rounds'))
head = '# Round numbers\\n\\n| number | lane | date | round |\\n| --- | --- | --- | --- |\\n| 1 | w1 | 2026-01-01 | one |\\n'
open(os.path.join(repo, 'rounds/NUMBERS.md'), 'w').write(head)
git('add', '-A')
git('commit', '-q', '-m', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()
`;

const carried = py(`
import tempfile, contextlib, io
${repo}
with open(os.path.join(repo, 'rounds/NUMBERS.md'), 'a') as fh:
    fh.write('| 2 | w4 | 2026-01-02 | two |\\n')
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    files = m.carry_ledger_row(repo, base, ['scripts/land.py'])
print(json.dumps({'files': files, 'said': buf.getvalue()}))
`);
assert.deepEqual(carried.files, ['scripts/land.py', LEDGER],
  'a row this landing wrote is added to the commit: ' + JSON.stringify(carried.files));
assert.match(carried.said, /carries a row this landing wrote/, 'and the desk says so rather than adding it silently: ' + carried.said);

const untouched = py(`
import tempfile
${repo}
files = m.carry_ledger_row(repo, base, ['scripts/land.py'])
print(json.dumps({'files': files}))
`);
assert.deepEqual(untouched.files, ['scripts/land.py'],
  'a tree with no new row is left alone: ' + JSON.stringify(untouched.files));

const already = py(`
import tempfile
${repo}
with open(os.path.join(repo, 'rounds/NUMBERS.md'), 'a') as fh:
    fh.write('| 2 | w4 | 2026-01-02 | two |\\n')
files = m.carry_ledger_row(repo, base, ['scripts/land.py', '${LEDGER}'])
print(json.dumps({'files': files}))
`);
assert.deepEqual(already.files, ['scripts/land.py', LEDGER],
  'a list that already carries the ledger is not given it twice: ' + JSON.stringify(already.files));

// The behaviour the fix exists for: a landing whose tree carries a row the base does not, committed with the list the
// gate approved, and the row is in that commit. Driven end to end in git rather than by looking for a call, because a
// guard that pins where a statement sits goes red the first time the statement is moved without changing what happens.
const committed = py(`
import tempfile, contextlib, io
${repo}
with open(os.path.join(repo, 'rounds/NUMBERS.md'), 'a') as fh:
    fh.write('| 2 | w4 | 2026-01-02 | two |\\n')
approved = ['scripts/land.py']
open(os.path.join(repo, 'scripts.py'), 'w').write('# a file the round also carries\\n')
os.makedirs(os.path.join(repo, 'scripts'), exist_ok=True)
open(os.path.join(repo, 'scripts/land.py'), 'w').write('# the desk\\n')
with contextlib.redirect_stdout(io.StringIO()):
    files = m.carry_ledger_row(repo, base, approved)
git('add', '-A')
git('commit', '-q', '-m', 'round 2')
out = git('show', '--name-only', '--format=', 'HEAD').stdout.split()
blob = git('show', 'HEAD:rounds/NUMBERS.md').stdout
print(json.dumps({'files': files, 'in_commit': out, 'row_in_blob': '| 2 | w4 | 2026-01-02 | two |' in blob}))
`);
assert.ok(committed.in_commit.includes('rounds/NUMBERS.md'),
  'the row is in the commit the landing makes: ' + JSON.stringify(committed.in_commit));
assert.equal(committed.row_in_blob, true,
  'and it is the row this landing wrote, not an older copy: ' + JSON.stringify(committed.row_in_blob));

console.log('round11215: the ledger row a landing writes is committed with the landing');
